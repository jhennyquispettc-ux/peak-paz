interface Entry<V> {
  value: Promise<V>;
  expiresAt: number;
}

export class TtlCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private generation = 0;

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
    private readonly now: () => number,
  ) {}

  getOrLoad(key: string, load: () => Promise<V>): Promise<V> {
    const current = this.now();
    const found = this.entries.get(key);
    if (found && found.expiresAt > current) return found.value;

    const generation = this.generation;
    const value = load();
    if (this.entries.size >= this.maxEntries) this.evictOldest();
    const entry = { value, expiresAt: current + this.ttlMs };
    this.entries.set(key, entry);
    value.then(
      () => {
        if (generation !== this.generation) this.dropIfCurrent(key, entry);
      },
      () => this.dropIfCurrent(key, entry),
    );
    return value;
  }

  invalidateAll(): void {
    this.generation += 1;
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }

  private dropIfCurrent(key: string, entry: Entry<V>): void {
    if (this.entries.get(key) === entry) this.entries.delete(key);
  }

  private evictOldest(): void {
    const oldest = this.entries.keys().next();
    if (!oldest.done) this.entries.delete(oldest.value);
  }
}
