interface Entry<V> {
  /** How much of it has arrived, 0–1. */
  fraction: number;
  value?: V;
  promise: Promise<V>;
  settle: (value: V) => void;
}

/**
 * Loads things by key: each once, a few at a time, in the order they were asked for, except that
 * an urgent request jumps the queue (what the player is waiting for comes before what they may
 * need later). `load` reports how much has arrived and must not reject: a failed load settles to a
 * stand-in value.
 */
export class LoadQueue<K, V> {
  private readonly entries = new Map<K, Entry<V>>();
  /** Asked for but not started, next one first. */
  private waiting: K[] = [];
  private active = 0;

  constructor(
    private readonly load: (key: K, report: (fraction: number) => void) => Promise<V>,
    private readonly parallel: number,
  ) {}

  /** Ask for `keys`; `urgent` ones go before everything not started yet. */
  want(keys: readonly K[], urgent = false): void {
    const fresh = [...new Set(keys)].filter((key) => !this.entries.has(key));
    for (const key of fresh) {
      let settle!: (value: V) => void;
      const promise = new Promise<V>((done) => (settle = done));
      this.entries.set(key, { fraction: 0, promise, settle });
    }
    if (urgent) {
      const first = new Set(keys.filter((key) => fresh.includes(key) || this.waiting.includes(key)));
      this.waiting = [...first, ...this.waiting.filter((key) => !first.has(key))];
    } else {
      this.waiting.push(...fresh);
    }
    this.pump();
  }

  /** The loaded value, or undefined while it is not here yet. */
  get(key: K): V | undefined {
    return this.entries.get(key)?.value;
  }

  has(key: K): boolean {
    return this.entries.get(key)?.fraction === 1;
  }

  /** Ask for `key` urgently and wait for it. */
  when(key: K): Promise<V> {
    this.want([key], true);
    return this.entries.get(key)!.promise;
  }

  /** Ask for `key` in its turn and wait for it. */
  arrival(key: K): Promise<V> {
    this.want([key]);
    return this.entries.get(key)!.promise;
  }

  /** How much of `key` has arrived, 0–1 (1 only once it is ready to use). */
  fraction(key: K): number {
    return this.entries.get(key)?.fraction ?? 0;
  }

  private pump(): void {
    while (this.active < this.parallel && this.waiting.length > 0) {
      const key = this.waiting.shift()!;
      const entry = this.entries.get(key)!;
      this.active++;
      // Not quite 1 until the value is there: `has` reads it.
      const report = (fraction: number) => {
        if (entry.value === undefined) entry.fraction = Math.min(0.99, Math.max(entry.fraction, fraction));
      };
      void this.load(key, report).then((value) => {
        entry.value = value;
        entry.fraction = 1;
        this.active--;
        entry.settle(value);
        this.pump();
      });
    }
  }
}
