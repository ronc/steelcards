// Forge Steel reads feature flags from browser localStorage. In Node there is none,
// so provide an empty in-memory store: no flags set means official content only.
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
	configurable: true,
	value: {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => { store.set(k, String(v)); },
		removeItem: (k: string) => { store.delete(k); },
		clear: () => store.clear(),
		key: (i: number) => [ ...store.keys() ][i] ?? null,
		get length() { return store.size; }
	}
});
