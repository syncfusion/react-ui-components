/**
 * Bounded cache of prepared per-column results.
 *
 * @private
 * @template T The cached value type.
 */
export class ColumnEventCache<T> {
    private dependencies: readonly unknown[] = [];
    private readonly entries: Map<string, T> = new Map<string, T>();
    private readonly maxEntries: number;

    public constructor(maxEntries: number = 4000) {
        this.maxEntries = maxEntries;
    }

    public sync(dependencies: readonly unknown[]): void {
        const same: boolean = dependencies.length === this.dependencies.length &&
            dependencies.every((value: unknown, position: number): boolean => Object.is(value, this.dependencies[position as number]));
        if (!same) {
            this.entries.clear();
            this.dependencies = dependencies;
        }
    }

    public get(key: string): T | undefined {
        return this.entries.get(key);
    }

    public set(key: string, value: T): void {
        this.entries.delete(key);
        this.entries.set(key, value);
        while (this.entries.size > this.maxEntries) {
            const oldest: string | undefined = this.entries.keys().next().value;
            if (oldest === undefined) { break; }
            this.entries.delete(oldest);
        }
    }

    public get size(): number {
        return this.entries.size;
    }
}
