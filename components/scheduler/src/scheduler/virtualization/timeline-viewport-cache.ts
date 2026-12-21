export interface TimelineViewportCacheEntry<T> {
    value: T;
    promise?: Promise<T>;
}

/**
 * Cache for data requested by a timeline resource viewport.
 *
 * @private
 */
export class TimelineViewportCache<T> {
    private readonly entries: Map<string, TimelineViewportCacheEntry<T>> = new Map();
    public get(key: string): T | undefined {
        const entry: TimelineViewportCacheEntry<T> | undefined = this.entries.get(key);
        if (!entry) { return undefined; }
        this.entries.delete(key);
        this.entries.set(key, entry);
        return entry.value;
    }

    public getPending(key: string): Promise<T> | undefined {
        return this.entries.get(key)?.promise;
    }

    public set(key: string, value: T): void {
        this.entries.delete(key);
        this.entries.set(key, { value });
    }

    public setPending(key: string, promise: Promise<T>): void {
        const existing: TimelineViewportCacheEntry<T> | undefined = this.entries.get(key);
        this.entries.set(key, { value: existing?.value as T, promise });
    }

    public clearPending(key: string, promise: Promise<T>): void {
        const entry: TimelineViewportCacheEntry<T> | undefined = this.entries.get(key);
        if (entry?.promise !== promise) { return; }
        if (entry.value === undefined) {
            this.entries.delete(key);
        } else {
            this.entries.set(key, { value: entry.value });
        }
    }

    public delete(key: string): void {
        this.entries.delete(key);
    }

    /**
     * Removes resolved entries rejected by `keep`. Entries with a request in flight are left for the request to settle.
     *
     * @param {Function} keep - Returns false for a stale key.
     * @returns {void}
     */
    public prune(keep: (key: string) => boolean): void {
        for (const [key, entry] of this.entries) {
            if (!entry.promise && !keep(key)) {
                this.entries.delete(key);
            }
        }
    }

    public clear(): void {
        this.entries.clear();
    }

    public get size(): number {
        return this.entries.size;
    }
}
