// The service worker that lets the game be played without a network. Written anew with every build, for it
// names that build's files (vite.config.ts). It must never keep a player on an old version: the page itself
// always comes from the network when there is one, and names the files that belong to it.
import { createHash } from "node:crypto";

const PREFIX = "last-banner-";

/** What runs in the worker; `shell` and `models` are lists of paths beside it. (Turned into text.) */
/* v8 ignore start */
function worker(SHELL, MODELS, FILES, STOCK) {
  const { self, caches } = globalThis;
  const page = new URL("./", self.registration.scope).href;
  /** How long the network may take over the page while there is one at hand (ms). */
  const PATIENCE = 4000;

  /** Put by all it takes to open the game: the page as the server has it, not as the browser remembers it. */
  const settle = async () => {
    const cache = await caches.open(SHELL);
    const [now] = await Promise.all([fetch(page, { cache: "reload" }), cache.addAll(FILES)]);
    if (!now.ok) throw new Error("the page is not there");
    await cache.put(page, now);
  };

  self.addEventListener("install", (e) => e.waitUntil(settle()));

  // Runs once no page of the version before is open any more.
  self.addEventListener("activate", (e) => {
    e.waitUntil(
      caches
        .keys()
        .then((names) =>
          names.filter((name) => name.startsWith("last-banner-") && name !== SHELL && name !== MODELS),
        )
        .then((old) => Promise.all(old.map((name) => caches.delete(name))))
        .then(() => self.clients.claim()),
    );
  });

  /** Put a copy by, without making anybody wait. (A full disk must not cost a player the game.) */
  const keep = (e, name, request, response) => {
    if (response.ok) {
      const copy = response.clone();
      const store = caches.open(name).then((cache) => cache.put(request, copy));
      e.waitUntil(store.catch(() => undefined));
    }
    return response;
  };

  /** The page: as it is now, or as it last was when there is no network, or hardly any. */
  const newest = async (e) => {
    const { request } = e;
    const kept = caches.match(page);
    // (From the server itself: a browser may remember a page for as long as the server allows it to.)
    const fresh = fetch(request, { cache: "no-cache" }).then(async (response) => {
      if (!response.ok) return (await kept) ?? response;
      return request.url === page ? keep(e, SHELL, page, response) : response;
    });
    const late = new Promise((done) => setTimeout(done, PATIENCE)).then(() => kept);
    try {
      return (await Promise.race([fresh, late])) ?? (await fresh);
    } catch (error) {
      const old = await kept;
      if (old) return old;
      throw error;
    }
  };

  /** What has its content in its name never changes. */
  const fixed = async (e) =>
    (await caches.match(e.request)) ?? keep(e, SHELL, e.request, await fetch(e.request));

  /** A model: the one at hand, and a look whether there is a newer one for the next time. */
  const stocked = async (e) => {
    const kept = await caches.match(e.request);
    const fresh = fetch(e.request, { cache: "no-cache" }).then((response) =>
      keep(e, MODELS, e.request, response),
    );
    if (!kept) return fresh;
    e.waitUntil(fresh.catch(() => undefined));
    return kept;
  };

  /** A model nobody has asked for yet. */
  const load = async (file) => {
    const url = new URL(file, page).href;
    const cache = await caches.open(MODELS);
    if (!(await cache.match(url))) await cache.add(url).catch(() => undefined);
  };

  self.addEventListener("fetch", (e) => {
    const { request } = e;
    const { origin, pathname } = new URL(request.url);
    if (request.method !== "GET" || origin !== self.location.origin) return;
    if (request.mode === "navigate") e.respondWith(newest(e));
    else if (pathname.includes("/assets/")) e.respondWith(fixed(e));
    else e.respondWith(stocked(e));
  });

  // Put on a home screen the game asks for everything, to be whole wherever it is opened.
  self.addEventListener("message", (e) => {
    if (e.data !== "everything") return;
    // One after the other: whoever is playing meanwhile goes first.
    e.waitUntil(STOCK.reduce((before, file) => before.then(() => load(file)), Promise.resolve()));
  });
}
/* v8 ignore stop */

/** The worker of a build: `files` are its scripts and styles, `stock` its models. */
export function serviceWorker(files, stock) {
  const id = createHash("sha256").update(files.toSorted().join("\n")).digest("hex").slice(0, 10);
  const args = [`${PREFIX}${id}`, `${PREFIX}models`, files, stock].map((a) => JSON.stringify(a));
  return `(${worker.toString()})(${args.join(", ")});\n`;
}
