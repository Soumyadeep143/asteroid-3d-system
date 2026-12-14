import { deleteCollection, loadCollections, saveCollection } from "./collections";

function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

let store;

beforeEach(() => {
  store = fakeStorage();
});

test("saves a collection and reads it back", () => {
  const result = saveCollection("Inner belt pair", [12, 44], Date.parse("2026-12-14T00:00:00Z"), store);
  expect(result.ok).toBe(true);
  const items = loadCollections(store);
  expect(items).toHaveLength(1);
  expect(items[0].name).toBe("Inner belt pair");
  expect(items[0].ids).toEqual([12, 44]);
  expect(items[0].savedAt).toBe("2026-12-14T00:00:00.000Z");
});

test("de-duplicates ids and replaces a collection with the same name", () => {
  saveCollection("pair", [1, 1, 2], Date.now(), store);
  saveCollection("pair", [3, 4], Date.now(), store);
  const items = loadCollections(store);
  expect(items).toHaveLength(1);
  expect(items[0].ids).toEqual([3, 4]);
});

test("refuses an empty name or no ids", () => {
  expect(saveCollection("", [1], Date.now(), store).ok).toBe(false);
  expect(saveCollection("name", [], Date.now(), store).ok).toBe(false);
});

test("deletes a collection", () => {
  saveCollection("a", [1], Date.now(), store);
  saveCollection("b", [2], Date.now(), store);
  expect(deleteCollection("a", store).map((item) => item.name)).toEqual(["b"]);
});

test("survives corrupted storage", () => {
  store.setItem("asteroid-orbit-lab:collections:v1", "not json");
  expect(loadCollections(store)).toEqual([]);
});

test("works with no storage at all", () => {
  expect(loadCollections(null)).toEqual([]);
  expect(saveCollection("x", [1], Date.now(), null).ok).toBe(false);
});
