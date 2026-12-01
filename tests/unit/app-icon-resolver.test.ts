import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppIconResolver, type ResolvedAppIcon } from '../../src/shared/app-icon-resolver';

const icon = (id: string): ResolvedAppIcon => ({ iconUrl: '/local/' + id + '.png', appName: id });
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const deferred = () => {
  let resolve!: (value: ResolvedAppIcon) => void;
  const promise = new Promise<ResolvedAppIcon>(r => { resolve = r; });
  return { promise, resolve };
};

describe('TV icon resolver', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it('deduplicates requests and caches successes', async () => {
    const changed = vi.fn();
    const resolver = new AppIconResolver(changed);
    const load = vi.fn(async (id: string) => icon(id));
    resolver.select('a', load);
    resolver.select('a', load);
    await flush();
    resolver.select('a', load);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(resolver.get('a')).toEqual(icon('a'));
  });

  it('cancels old selections and ignores non-abortable late responses', async () => {
    const changed = vi.fn();
    const resolver = new AppIconResolver(changed);
    const old = deferred();
    const load = vi.fn((id: string, _signal: AbortSignal) => id === 'a' ? old.promise : Promise.resolve(icon(id)));
    resolver.select('a', load);
    await flush();
    resolver.select('b', load);
    expect(load.mock.calls[0][1].aborted).toBe(true);
    await flush();
    old.resolve(icon('a'));
    await flush();
    expect(resolver.get('a')).toBeUndefined();
    expect(resolver.get('b')).toEqual(icon('b'));
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('times out a hung request and retries after cooldown', async () => {
    const resolver = new AppIconResolver(vi.fn(), 100, 1000);
    const old = deferred();
    const load = vi.fn((_: string, _signal: AbortSignal) => old.promise);
    resolver.select('a', load);
    await flush();
    await vi.advanceTimersByTimeAsync(100);
    expect(load.mock.calls[0][1].aborted).toBe(true);
    resolver.select('a', load);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    const retry = vi.fn(async () => icon('a'));
    resolver.select('a', retry);
    await flush();
    old.resolve(icon('stale'));
    await flush();
    expect(retry).toHaveBeenCalledTimes(1);
    expect(resolver.get('a')).toEqual(icon('a'));
  });

  it('allows reconnect retry and clears cache on config reset', async () => {
    const resolver = new AppIconResolver(vi.fn());
    const fail = vi.fn(async () => { throw Error('offline'); });
    resolver.select('a', fail);
    await flush();
    resolver.select('a', fail);
    await flush();
    expect(fail).toHaveBeenCalledTimes(1);
    resolver.retryFailures();
    const load = vi.fn(async () => icon('a'));
    resolver.select('a', load);
    await flush();
    expect(resolver.get('a')).toEqual(icon('a'));
    resolver.reset();
    expect(resolver.get('a')).toBeUndefined();
  });

  it('requests a fresh render after a failed lookup even without a new HA state', async () => {
    const changed = vi.fn();
    const resolver = new AppIconResolver(changed, 100, 1000);
    const load = vi.fn(async () => { throw Error('offline'); });
    resolver.select('a', load);
    await flush();
    resolver.select('a', load);
    await vi.advanceTimersByTimeAsync(999);
    expect(changed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);
    const retry = vi.fn(async () => icon('a'));
    resolver.select('a', retry);
    await flush();
    expect(resolver.get('a')).toEqual(icon('a'));
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('cancels retry notifications when selection changes or the card disconnects', async () => {
    const changed = vi.fn();
    const resolver = new AppIconResolver(changed, 100, 1000);
    const load = vi.fn(async () => { throw Error('offline'); });
    resolver.select('a', load);
    await flush();
    resolver.select(undefined, load);
    await vi.advanceTimersByTimeAsync(1000);
    expect(changed).not.toHaveBeenCalled();
    resolver.select('b', load);
    await flush();
    resolver.cancel();
    await vi.advanceTimersByTimeAsync(1000);
    expect(changed).not.toHaveBeenCalled();
  });

  it('cancels work on disconnect and keeps the cache bounded', async () => {
    const changed = vi.fn();
    const resolver = new AppIconResolver(changed, 100, 1000, 2);
    const old = deferred();
    const load = vi.fn((_: string, _signal: AbortSignal) => old.promise);
    resolver.select('a', load);
    await flush();
    resolver.cancel();
    expect(load.mock.calls[0][1].aborted).toBe(true);
    old.resolve(icon('a'));
    await flush();
    expect(changed).not.toHaveBeenCalled();
    for (const id of ['b','c','d']) {
      resolver.select(id, async () => icon(id));
      await flush();
    }
    expect(resolver.get('b')).toBeUndefined();
    expect(resolver.get('c')).toEqual(icon('c'));
    expect(resolver.get('d')).toEqual(icon('d'));
  });
});
