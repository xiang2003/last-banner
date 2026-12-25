(function worker(SHELL, MODELS, FILES, STOCK) {
	const { self, caches } = globalThis;
	const page = new URL("./", self.registration.scope).href;
	/** How long the network may take over the page while there is one at hand (ms). */
	const PATIENCE = 4e3;
	/** Put by all it takes to open the game: the page as the server has it, not as the browser remembers it. */
	const settle = async () => {
		const cache = await caches.open(SHELL);
		const [now] = await Promise.all([fetch(page, { cache: "reload" }), cache.addAll(FILES)]);
		if (!now.ok) throw new Error("the page is not there");
		await cache.put(page, now);
	};
	self.addEventListener("install", (e) => e.waitUntil(settle()));
	self.addEventListener("activate", (e) => {
		e.waitUntil(caches.keys().then((names) => names.filter((name) => name.startsWith("last-banner-") && name !== SHELL && name !== MODELS)).then((old) => Promise.all(old.map((name) => caches.delete(name)))).then(() => self.clients.claim()));
	});
	/** Put a copy by, without making anybody wait. (A full disk must not cost a player the game.) */
	const keep = (e, name, request, response) => {
		if (response.ok) {
			const copy = response.clone();
			const store = caches.open(name).then((cache) => cache.put(request, copy));
			e.waitUntil(store.catch(() => void 0));
		}
		return response;
	};
	/** The page: as it is now, or as it last was when there is no network, or hardly any. */
	const newest = async (e) => {
		const { request } = e;
		const kept = caches.match(page);
		const fresh = fetch(request, { cache: "no-cache" }).then(async (response) => {
			if (!response.ok) return await kept ?? response;
			return request.url === page ? keep(e, SHELL, page, response) : response;
		});
		const late = new Promise((done) => setTimeout(done, PATIENCE)).then(() => kept);
		try {
			return await Promise.race([fresh, late]) ?? await fresh;
		} catch (error) {
			const old = await kept;
			if (old) return old;
			throw error;
		}
	};
	/** What has its content in its name never changes. */
	const fixed = async (e) => await caches.match(e.request) ?? keep(e, SHELL, e.request, await fetch(e.request));
	/** A model: the one at hand, and a look whether there is a newer one for the next time. */
	const stocked = async (e) => {
		const kept = await caches.match(e.request);
		const fresh = fetch(e.request, { cache: "no-cache" }).then((response) => keep(e, MODELS, e.request, response));
		if (!kept) return fresh;
		e.waitUntil(fresh.catch(() => void 0));
		return kept;
	};
	/** A model nobody has asked for yet. */
	const load = async (file) => {
		const url = new URL(file, page).href;
		const cache = await caches.open(MODELS);
		if (!await cache.match(url)) await cache.add(url).catch(() => void 0);
	};
	self.addEventListener("fetch", (e) => {
		const { request } = e;
		const { origin, pathname } = new URL(request.url);
		if (request.method !== "GET" || origin !== self.location.origin) return;
		if (request.mode === "navigate") e.respondWith(newest(e));
		else if (pathname.includes("/assets/")) e.respondWith(fixed(e));
		else e.respondWith(stocked(e));
	});
	self.addEventListener("message", (e) => {
		if (e.data !== "everything") return;
		e.waitUntil(STOCK.reduce((before, file) => before.then(() => load(file)), Promise.resolve()));
	});
})("last-banner-0c8d141555", "last-banner-models", ["assets/main-BoLuQzrc.js","assets/Ground-CByqAeEU.js","assets/pixelfx-DHSMbV-D.js","assets/rolldown-runtime-P3Pd_6ND.js","assets/three-x2k2eGuy.js","assets/draco_decoder-C32yEggz.wasm","assets/draco_decoder-Z1_iN-Ht.wasm","assets/draco_decoder-fzg4nYZr.js","assets/draco_wasm_wrapper-DxJM36Ib.js","assets/draco_wasm_wrapper-fZCQGLGb.js","assets/main-P0PgVMMM.css"], ["units/rts-units-abyss-executioner.glb","units/rts-units-angel-apprentice.glb","units/rts-units-antler-archer.glb","units/rts-units-archangel.glb","units/rts-units-archer.glb","units/rts-units-archmage.glb","units/rts-units-armored-giant.glb","units/rts-units-ash-duke.glb","units/rts-units-avenger.glb","units/rts-units-axe-thrower.glb","units/rts-units-banner-bearer.glb","units/rts-units-blade-dancer.glb","units/rts-units-blowgun-hunter.glb","units/rts-units-boar-rider.glb","units/rts-units-bone-archer.glb","units/rts-units-bone-golem.glb","units/rts-units-bone-rider.glb","units/rts-units-censer-bearer.glb","units/rts-units-chameleon-shaman.glb","units/rts-units-crossbowman.glb","units/rts-units-cultist-summoner.glb","units/rts-units-dart-thrower.glb","units/rts-units-death-knight.glb","units/rts-units-demolition-master.glb","units/rts-units-demon-legionary.glb","units/rts-units-dwarf-engineer.glb","units/rts-units-dwarf-miner.glb","units/rts-units-dwarf-musketeer.glb","units/rts-units-dwarf-shieldbearer.glb","units/rts-units-dwarf-thane.glb","units/rts-units-elf-druid.glb","units/rts-units-elf-forester.glb","units/rts-units-feathered-chief.glb","units/rts-units-footman.glb","units/rts-units-gate-warden.glb","units/rts-units-goblin-porter.glb","units/rts-units-gravedigger.glb","units/rts-units-grove-lord.glb","units/rts-units-grove-warden.glb","units/rts-units-halberdier.glb","units/rts-units-herald-trumpeter.glb","units/rts-units-horse-archer.glb","units/rts-units-imp-stoker.glb","units/rts-units-knight-mounted.glb","units/rts-units-leaf-seer.glb","units/rts-units-lich-king.glb","units/rts-units-lightbearer.glb","units/rts-units-lord-commander.glb","units/rts-units-mage.glb","units/rts-units-magma-colossus.glb","units/rts-units-marble-colossus.glb","units/rts-units-mourner.glb","units/rts-units-necromancer.glb","units/rts-units-nightmare-rider.glb","units/rts-units-ogre-mercenary.glb","units/rts-units-orc-blademaster.glb","units/rts-units-orc-brute.glb","units/rts-units-orc-grunt.glb","units/rts-units-orc-seer.glb","units/rts-units-orc-shaman.glb","units/rts-units-orc-warlord.glb","units/rts-units-paladin.glb","units/rts-units-peasant.glb","units/rts-units-pegasus-knight.glb","units/rts-units-plague-doctor.glb","units/rts-units-priest.glb","units/rts-units-ram-rider.glb","units/rts-units-ranger.glb","units/rts-units-reed-gatherer.glb","units/rts-units-ring-thrower.glb","units/rts-units-rune-priest.glb","units/rts-units-runner-rider.glb","units/rts-units-scale-oracle.glb","units/rts-units-scale-warrior.glb","units/rts-units-skeleton-warrior.glb","units/rts-units-spine-hurler.glb","units/rts-units-stag-rider.glb","units/rts-units-steam-golem.glb","units/rts-units-sun-priestess.glb","units/rts-units-swamp-bulwark.glb","units/rts-units-thunder-warden.glb","units/rts-units-totem-keeper.glb","units/rts-units-treant.glb","units/rts-units-war-drummer.glb","units/rts-units-whisper-matron.glb","units/rts-units-wind-harpist.glb","scenery/nature.glb"]);
