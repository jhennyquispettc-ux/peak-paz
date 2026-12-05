import { TtlCache } from './ttl-cache.js';

describe('TtlCache', () => {
  let now = 0;
  const build = (maxEntries = 10) =>
    new TtlCache<number>(1000, maxEntries, () => now);

  beforeEach(() => {
    now = 0;
  });

  it('loads once while the entry is fresh', async () => {
    const cache = build();
    const load = vi.fn(async () => 7);

    expect(await cache.getOrLoad('a', load)).toBe(7);
    expect(await cache.getOrLoad('a', load)).toBe(7);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('shares one load between simultaneous callers', async () => {
    const cache = build();
    const load = vi.fn(async () => 1);

    await Promise.all([cache.getOrLoad('a', load), cache.getOrLoad('a', load)]);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('loads again after the time to live', async () => {
    const cache = build();
    const load = vi.fn(async () => 1);

    await cache.getOrLoad('a', load);
    now = 1001;
    await cache.getOrLoad('a', load);

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not keep a failed load', async () => {
    const cache = build();
    const load = vi
      .fn<() => Promise<number>>()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValueOnce(5);

    await expect(cache.getOrLoad('a', load)).rejects.toThrow('fail');
    expect(await cache.getOrLoad('a', load)).toBe(5);
  });

  it('forgets everything on invalidation', async () => {
    const cache = build();
    const load = vi.fn(async () => 1);

    await cache.getOrLoad('a', load);
    cache.invalidateAll();
    await cache.getOrLoad('a', load);

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not keep a value whose load started before an invalidation', async () => {
    const cache = build();
    let release: (value: number) => void = () => undefined;
    const slow = new Promise<number>((resolve) => (release = resolve));
    const first = cache.getOrLoad('a', () => slow);

    cache.invalidateAll();
    release(1);
    await first;
    const reload = vi.fn(async () => 2);

    expect(await cache.getOrLoad('a', reload)).toBe(2);
  });

  it('drops the oldest entry when it is full', async () => {
    const cache = build(2);

    await cache.getOrLoad('a', async () => 1);
    await cache.getOrLoad('b', async () => 2);
    await cache.getOrLoad('c', async () => 3);

    expect(cache.size).toBe(2);
  });
});
