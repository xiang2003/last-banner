/** Where things are put away, each under its number. */
export interface Chest<T> {
  all: () => Promise<T[]>;
  put: (one: T) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
}

const settled = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((done, fail) => {
    request.addEventListener("success", () => done(request.result));
    request.addEventListener("error", () => fail(request.error ?? new Error("IndexedDB")));
  });

/** A database of the browser's own: what is kept there is far too large for the save. */
export function database<T>(name: string, store: string): Chest<T> {
  const open = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
    const opening = indexedDB.open(name, 1);
    opening.addEventListener("upgradeneeded", () =>
      opening.result.createObjectStore(store, { keyPath: "id" }),
    );
    const db = await settled(opening);
    const transaction = db.transaction(store, mode);
    transaction.addEventListener("complete", () => db.close());
    return transaction.objectStore(store);
  };
  return {
    all: async () => settled((await open("readonly")).getAll() as IDBRequest<T[]>),
    put: async (one) => settled((await open("readwrite")).put(one)),
    remove: async (id) => settled((await open("readwrite")).delete(id)),
  };
}

/**
 * The last of something, on this device only: `room` of them, and the oldest makes way for a new one. A browser
 * that keeps nothing (a private window, a full disk) simply has an empty shelf.
 */
export class Shelf<T extends { id: number }> {
  constructor(
    private readonly chest: Chest<T>,
    private readonly room: number,
  ) {}

  /** The newest first. */
  async list(): Promise<T[]> {
    try {
      return (await this.chest.all()).toSorted((a, b) => b.id - a.id);
    } catch {
      return [];
    }
  }

  async keep(one: T): Promise<void> {
    try {
      await this.chest.put(one);
      await this.clear((await this.list()).slice(this.room));
    } catch {
      // It was there while it lasted.
    }
  }

  protected async clear(old: readonly T[]): Promise<void> {
    await Promise.all(old.map(({ id }) => this.chest.remove(id)));
  }
}
