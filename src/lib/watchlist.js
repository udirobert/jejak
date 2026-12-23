import { useSyncExternalStore } from "react";

// In-app price watchlist (docs/consumer-feel.md §7) — the honest channel
// available today: persisted locally, prices shown as "when you watched
// them". Push alerts need a service-worker subscription backend (VAPID +
// server store), which doesn't exist yet; the UI never implies live
// monitoring it can't deliver.
const KEY = "jejak:watchlist:v1";
let cache = null;
const listeners = new Set();

function read() {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items) {
  cache = items;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // private mode / quota — the in-memory list still works this session
  }
  listeners.forEach((l) => l());
}

function subscribe(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function toggleWatch(item) {
  const items = read();
  if (items.some((i) => i.key === item.key)) {
    write(items.filter((i) => i.key !== item.key));
    return false;
  }
  write([{ ...item, addedAt: Date.now() }, ...items]);
  return true;
}

export function useWatchlist() {
  const items = useSyncExternalStore(subscribe, read, () => []);
  return items;
}
