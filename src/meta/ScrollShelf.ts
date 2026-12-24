import type { Tale } from "../render/scrollPaint";

/** So many are kept; the oldest makes room for a new one. */
export const SHELF = 12;
const NAME = "lastBanner.scrolls";
const STORE = "scrolls";

/** A scroll put away: its pictures as files. */
export type KeptScroll = Tale<ArrayBuffer> & { id: number };

/** Where they are put away. */
export interface Chest {
  all: () => Promise<KeptScroll[]>;
  put: (one: KeptScroll) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
}

const settled = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((done, fail) => {
    request.addEventListener("success", () => done(request.result));
    request.addEventListener("error", () => fail(request.error ?? new Error("IndexedDB")));
  });

async function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const opening = indexedDB.open(NAME, 1);
  opening.addEventListener("upgradeneeded", () => opening.result.createObjectStore(STORE, { keyPath: "id" }));
  const db = await settled(opening);
  const transaction = db.transaction(STORE, mode);
  transaction.addEventListener("complete", () => db.close());
  return transaction.objectStore(STORE);
}

/** The browser's own database: pictures are far too large for the save. */
const DATABASE: Chest = {
  all: async () => settled((await store("readonly")).getAll() as IDBRequest<KeptScroll[]>),
  put: async (one) => settled((await store("readwrite")).put(one)),
  remove: async (id) => settled((await store("readwrite")).delete(id)),
};

/**
 * 藏卷: the scrolls of the last runs, on this device only. A browser that keeps nothing (a private window, a
 * full disk) simply has an empty shelf.
 */
export class ScrollShelf {
  constructor(private readonly chest: Chest = DATABASE) {}

  /** The newest first. */
  async list(): Promise<KeptScroll[]> {
    try {
      return (await this.chest.all()).toSorted((a, b) => b.id - a.id);
    } catch {
      return [];
    }
  }

  async keep(scroll: KeptScroll): Promise<void> {
    try {
      await this.chest.put(scroll);
      const old = (await this.list()).slice(SHELF);
      await Promise.all(old.map(({ id }) => this.chest.remove(id)));
    } catch {
      // It is still to be seen at the end of its run.
    }
  }
}
