import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { serviceWorker } from "./offline.mjs";

const BASE = "https://example.test/game/";

/** (What a worker names without its place is beside it.) */
const urlOf = (r) => new URL(typeof r === "string" ? r : r.url, BASE).href;

/** A browser's side of a service worker: caches, a network that can be cut, and its events. */
function browser(code, { stores = new Map(), memory = new Map() } = {}) {
  const net = { up: true, slow: false, ok: true, room: true, asked: [], files: new Map() };
  const answer = (body, ok = true) => ({ ok, body, clone: () => answer(body, ok) });
  // The browser's own memory: what it was once told it goes on telling, unless the server is to be asked.
  const fetch = async (r, { cache } = {}) => {
    if (!cache && memory.has(urlOf(r))) return answer(memory.get(urlOf(r)));
    net.asked.push(urlOf(r));
    if (!net.up) throw new TypeError("no network");
    if (net.slow) await new Promise(() => undefined);
    if (!net.ok) return answer("gone", false);
    const body = net.files.get(urlOf(r)) ?? `now:${urlOf(r)}`;
    memory.set(urlOf(r), body);
    return answer(body);
  };
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    const put = async (r, response) => {
      if (!net.room) throw new Error("the disk is full");
      store.set(urlOf(r), response);
    };
    const add = async (r) => put(r, await fetch(r));
    return { put, add, addAll: (all) => Promise.all(all.map(add)), match: async (r) => store.get(urlOf(r)) };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (r) => [...stores.values()].map((s) => s.get(urlOf(r))).find(Boolean),
  };
  const on = {};
  const self = {
    registration: { scope: BASE },
    location: new URL(BASE),
    clients: { claim: async () => undefined },
    addEventListener: (name, listener) => (on[name] = listener),
  };
  // (Whatever waits for a while has waited long enough at once.)
  runInNewContext(code, { self, caches, fetch, URL, setTimeout: (done) => setTimeout(done) });
  const tell = async (name, event = {}) => {
    const waits = [];
    let response;
    on[name]({ ...event, waitUntil: (p) => waits.push(p), respondWith: (p) => (response = p) });
    const body = (await response)?.body;
    await Promise.all(waits);
    // (Meanwhile another may have been added.)
    await Promise.all(waits);
    return body;
  };
  const get = (path, mode = "cors") =>
    tell("fetch", { request: { url: new URL(path, BASE).href, method: "GET", mode } });
  return { net, stores, memory, tell, get };
}

const FILES = ["assets/main-abc.js", "assets/main-def.css"];
const STOCK = ["units/hero.glb", "units/orc.glb"];

describe("the service worker", () => {
  it("opens the page without a network once it was there, with everything it needs", async () => {
    const { net, tell, get } = browser(serviceWorker(FILES, STOCK));
    await tell("install");
    net.up = false;
    expect(await get("./", "navigate")).toBe(`now:${BASE}`);
    expect(await get("./?day=2026-11-20", "navigate")).toBe(`now:${BASE}`);
    expect(await get(FILES[0])).toBe(`now:${BASE}${FILES[0]}`);
  });

  it("never keeps anybody on an old page while there is a network", async () => {
    const { net, tell, get } = browser(serviceWorker(FILES, STOCK));
    await tell("install");
    net.files.set(BASE, "newer");
    expect(await get("./", "navigate")).toBe("newer");
    net.up = false;
    expect(await get("./", "navigate")).toBe("newer");
  });

  it("puts by the new page with the new version, not the one the browser remembers", async () => {
    const first = browser(serviceWorker(FILES, STOCK));
    await first.tell("install");
    const next = browser(serviceWorker(["assets/main-xyz.js"], STOCK), first);
    next.net.files.set(BASE, "newer");
    await next.tell("install");
    await next.tell("activate");
    next.net.up = false;
    expect(await next.get("./", "navigate")).toBe("newer");
  });

  it("does not let a player wait for a network that hardly is one, or for a server that is down", async () => {
    const { net, tell, get } = browser(serviceWorker(FILES, STOCK));
    await tell("install");
    net.slow = true;
    expect(await get("./", "navigate")).toBe(`now:${BASE}`);
    net.slow = false;
    net.ok = false;
    expect(await get("./", "navigate")).toBe(`now:${BASE}`);
    // What is not there at all is what the server says it is.
    expect(await get("units/nobody.glb")).toBe("gone");
  });

  it("plays on when there is no room left to keep anything", async () => {
    const { net, get, stores } = browser(serviceWorker(FILES, STOCK));
    net.room = false;
    expect(await get(STOCK[0])).toBe(`now:${BASE}${STOCK[0]}`);
    expect(await get(FILES[0])).toBe(`now:${BASE}${FILES[0]}`);
    expect(await get("./", "navigate")).toBe(`now:${BASE}`);
    expect([...stores.values()].every((s) => s.size === 0)).toBe(true);
  });

  it("does not ask again for what has its content in its name, but does for a model", async () => {
    const { net, tell, get } = browser(serviceWorker(FILES, STOCK));
    await tell("install");
    net.asked.length = 0;
    await get(FILES[1]);
    expect(net.asked).toEqual([]);
    const model = `${BASE}${STOCK[0]}`;
    expect(await get(STOCK[0])).toBe(`now:${model}`);
    net.files.set(model, "better");
    // The one at hand at once, the better one the next time.
    expect(await get(STOCK[0])).toBe(`now:${model}`);
    expect(await get(STOCK[0])).toBe("better");
  });

  it("keeps the models from one version to the next, and nothing else", async () => {
    const first = browser(serviceWorker(FILES, STOCK));
    await first.tell("install");
    await first.get(STOCK[0]);
    const next = browser(serviceWorker(["assets/main-xyz.js"], STOCK), first);
    await next.tell("install");
    first.stores.set("somebody-elses", new Map());
    await next.tell("activate");
    expect([...next.stores.keys()].toSorted()).toEqual([
      expect.stringMatching(/^last-banner-[0-9a-f]{10}$/),
      "last-banner-models",
      "somebody-elses",
    ]);
    next.net.up = false;
    expect(await next.get(STOCK[0])).toBe(`now:${BASE}${STOCK[0]}`);
  });

  it("fetches every model when asked to, but none twice", async () => {
    const { net, tell, get } = browser(serviceWorker(FILES, STOCK));
    await get(STOCK[0]);
    net.asked.length = 0;
    await tell("message", { data: "everything" });
    expect(net.asked).toEqual([`${BASE}${STOCK[1]}`]);
  });

  it("leaves other sites and what is sent alone", async () => {
    const { tell, net } = browser(serviceWorker(FILES, STOCK));
    const request = { url: "https://elsewhere.test/a.js", method: "GET", mode: "cors" };
    expect(await tell("fetch", { request })).toBeUndefined();
    expect(await tell("fetch", { request: { ...request, url: BASE, method: "POST" } })).toBeUndefined();
    expect(net.asked).toEqual([]);
  });
});
