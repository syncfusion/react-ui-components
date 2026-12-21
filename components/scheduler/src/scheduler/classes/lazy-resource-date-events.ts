/**
 * Prepares a leaf resource's events on first request and keeps the result in a bounded cache.
 *
 * @private
 * @template T The prepared value type.
 */
export class LazyResourceDateEvents<T> {
    private readonly entries: Map<number, T> = new Map<number, T>();
    private readonly compute: (groupIndex: number) => T;
    private readonly maxEntries: number;

    public constructor(compute: (groupIndex: number) => T, maxEntries: number = 4000) {
        this.compute = compute;
        this.maxEntries = maxEntries;
    }

    public get(groupIndex: number): T {
        if (this.entries.has(groupIndex)) {
            const hit: T = this.entries.get(groupIndex);
            this.entries.delete(groupIndex);
            this.entries.set(groupIndex, hit);
            return hit;
        }
        const value: T = this.compute(groupIndex);
        this.entries.set(groupIndex, value);
        while (this.entries.size > this.maxEntries) {
            const oldest: number = this.entries.keys().next().value as number;
            this.entries.delete(oldest);
        }
        return value;
    }

    public get size(): number {
        return this.entries.size;
    }
}
