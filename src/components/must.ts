// For what the page itself guarantees, like an element from the same component or a WebGL object on a
// live context. If it is missing after all, the error names it instead of a TypeError somewhere later.
export function must<T>(value: T | null | undefined, what: string): T {
	if (value == null) throw new Error(`Missing ${what}`);
	return value;
}
