import { buildHash, parseHash } from "./urlState";

describe("urlState", () => {
  test("round-trips view, filters, page, sort and selection", () => {
    const state = {
      view: "catalog",
      filters: { q: "apollo", classes: ["Apollo", "Amor"], aMin: 1, aMax: 2.5, eMin: 0, eMax: 0.5, iMin: 0, iMax: 90, neo: true, pha: false },
      page: 3,
      sort: { field: "e", order: "desc" },
      id: 37513,
    };
    const parsed = parseHash(buildHash(state));
    expect(parsed.view).toBe("catalog");
    expect(parsed.filters.q).toBe("apollo");
    expect(parsed.filters.classes).toEqual(["Apollo", "Amor"]);
    expect(parsed.filters.aMin).toBe(1);
    expect(parsed.filters.aMax).toBe(2.5);
    expect(parsed.filters.neo).toBe(true);
    expect(parsed.page).toBe(3);
    expect(parsed.sort).toEqual({ field: "e", order: "desc" });
    expect(parsed.id).toBe(37513);
  });

  test("returns null for an empty hash so the caller keeps its defaults", () => {
    expect(parseHash("")).toBeNull();
    expect(parseHash("#")).toBeNull();
  });

  test("ignores an unknown view and keeps the default filters", () => {
    const parsed = parseHash("#nonsense");
    expect(parsed.view).toBe("orrery");
    expect(parsed.filters.q).toBe("");
    expect(parsed.filters.classes).toEqual([]);
  });

  test("omits defaults from the hash so a plain view stays short", () => {
    const filters = { q: "", classes: [], aMin: 0.5, aMax: 6, eMin: 0, eMax: 1, iMin: 0, iMax: 180, neo: false, pha: false };
    expect(buildHash({ view: "orrery", filters, page: 0, sort: { field: "a", order: "asc" }, id: null })).toBe("#orrery");
  });

  test("survives a malformed query without throwing", () => {
    const parsed = parseHash("#catalog?aMin=abc&id=xyz&page=-4");
    expect(parsed.filters.aMin).toBe(0.5);
    expect(parsed.id).toBeNull();
    expect(parsed.page).toBe(0);
  });
});
