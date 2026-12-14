// Saved collections of record ids. They live in this browser only: there is no
// account on this site and nothing is sent anywhere, which the UI says.

const KEY = "asteroid-orbit-lab:collections:v1";
const MAX = 40;

function storage() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

export function loadCollections(store = storage()) {
  if (!store) return [];
  try {
    const raw = store.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) => item && typeof item.name === "string" && Array.isArray(item.ids) && item.ids.every(Number.isInteger)
    );
  } catch (error) {
    return [];
  }
}

function persist(items, store = storage()) {
  if (!store) return false;
  try {
    store.setItem(KEY, JSON.stringify(items.slice(0, MAX)));
    return true;
  } catch (error) {
    return false;
  }
}

export function saveCollection(name, ids, now = Date.now(), store = storage()) {
  const clean = [...new Set((ids || []).filter(Number.isInteger))];
  const label = String(name || "").trim();
  if (!label || clean.length === 0) return { ok: false, reason: "empty" };
  const items = loadCollections(store).filter((item) => item.name !== label);
  const next = [{ name: label, ids: clean, savedAt: new Date(now).toISOString() }, ...items];
  return persist(next, store) ? { ok: true, collections: next } : { ok: false, reason: "unavailable" };
}

export function deleteCollection(name, store = storage()) {
  const next = loadCollections(store).filter((item) => item.name !== name);
  persist(next, store);
  return next;
}

export const COLLECTIONS_KEY = KEY;
