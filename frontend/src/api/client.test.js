import { buildQuery } from "./client";

test("buildQuery drops empty values and keeps order", () => {
  expect(buildQuery({ limit: 50, offset: 0, q: "" })).toBe("?limit=50&offset=0");
});

test("buildQuery repeats array parameters", () => {
  expect(buildQuery({ orbit_class: ["Apollo", "Amor"] })).toBe("?orbit_class=Apollo&orbit_class=Amor");
});

test("buildQuery ignores null and undefined", () => {
  expect(buildQuery({ a_min: null, a_max: 2.5, neo: undefined })).toBe("?a_max=2.5");
});

test("buildQuery returns an empty string when nothing is set", () => {
  expect(buildQuery({})).toBe("");
});
