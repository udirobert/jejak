// In-memory @netlify/blobs stand-in for local verification.
const stores = new Map();
function mem(name) {
  if (!stores.has(name)) stores.set(name, new Map());
  return stores.get(name);
}
export function getStore({ name }) {
  const m = mem(name);
  return {
    async get(key, opts = {}) {
      const v = m.get(key);
      if (v === undefined) return null;
      if (opts.type === "json") return JSON.parse(v);
      return v;
    },
    async set(key, value) { m.set(key, typeof value === "string" ? value : String(value)); },
    async setJSON(key, value) { m.set(key, JSON.stringify(value)); },
    async list() { return { blobs: [...m.keys()].map((k) => ({ key: k })) }; },
  };
}
globalThis.__blobmem = stores;
export function __dump() {
  return Object.fromEntries([...stores.entries()].map(([n, s]) => [n, [...s.entries()]]));
}
