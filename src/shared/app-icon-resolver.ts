export interface ResolvedAppIcon {
  iconUrl: string;
  appName?: string;
}
type Loader = (packageId: string, signal: AbortSignal) => Promise<ResolvedAppIcon>;
type Entry = { value?: ResolvedAppIcon; expires: number };
type Pending = { id: string; controller: AbortController; timeout: ReturnType<typeof setTimeout> };

// One active request per card; timeout invalidates even non-abortable HA callApi results.
export class AppIconResolver {
  private cache = new Map<string, Entry>();
  private pending?: Pending;
  private selectedId?: string;
  private retryTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly changed: () => void,
    private readonly timeoutMs = 10_000,
    private readonly retryMs = 60_000,
    private readonly maxEntries = 64
  ) {}

  get(id: string): ResolvedAppIcon | undefined {
    const entry = this.cache.get(id);
    return entry && entry.expires > Date.now() ? entry.value : undefined;
  }

  select(id: string | undefined, load: Loader): void {
    if (this.selectedId !== id) {
      this.cancel();
      this.selectedId = id;
    }
    if (!id || this.pending) return;
    const cached = this.cache.get(id);
    if (cached && cached.expires > Date.now()) {
      if (!cached.value) this.scheduleRetry(id, cached.expires);
      return;
    }
    this.clearRetry();

    const controller = new AbortController();
    const pending: Pending = {
      id,
      controller,
      timeout: setTimeout(() => {
        if (this.pending !== pending) return;
        this.finish(pending, { expires: Date.now() + this.retryMs });
        controller.abort();
      }, this.timeoutMs),
    };
    this.pending = pending;
    void Promise.resolve().then(() => {
      if (this.pending !== pending) return undefined;
      return load(id, controller.signal);
    }).then(value => {
      if (value) this.finish(pending, { value, expires: Date.now() + 24 * 60 * 60 * 1000 });
    }, () => this.finish(pending, { expires: Date.now() + this.retryMs }));
  }

  retryFailures(): void {
    for (const [id, entry] of this.cache) if (!entry.value) this.cache.delete(id);
  }

  cancel(): void {
    this.selectedId = undefined;
    this.clearRetry();
    const pending = this.pending;
    if (!pending) return;
    this.pending = undefined;
    clearTimeout(pending.timeout);
    pending.controller.abort();
  }

  reset(): void {
    this.cancel();
    this.cache.clear();
  }

  private clearRetry(): void {
    if (this.retryTimer !== undefined) clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
  }

  private scheduleRetry(id: string, expires: number): void {
    if (this.selectedId !== id || this.retryTimer !== undefined) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      // Ask the card to re-evaluate its current config, not an old loader.
      if (this.selectedId === id) this.changed();
    }, Math.max(0, expires - Date.now()));
  }

  private finish(pending: Pending, entry: Entry): void {
    if (this.pending !== pending) return;
    clearTimeout(pending.timeout);
    this.pending = undefined;
    this.cache.delete(pending.id);
    this.cache.set(pending.id, entry);
    while (this.cache.size > this.maxEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
    if (entry.value) this.changed();
    else this.scheduleRetry(pending.id, entry.expires);
  }
}
