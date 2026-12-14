import { compareRecords, diffRows, formatCompareValue, formatDelta, formatEpoch, sameEpoch } from "./compare";

const base = {
  id: 1,
  a: 2.7,
  e: 0.1,
  i: 5,
  epoch: 2459200.5,
  perihelion_distance: 2.43,
  aphelion_distance: 2.97,
  orbital_period: 4.4,
  H: 11.2,
};

test("refuses a comparison across two epochs and names both", () => {
  const result = compareRecords({ ...base, id: 7 }, { ...base, id: 9, epoch: 2459000.5 });
  expect(result.ok).toBe(false);
  expect(result.reason).toBe("epoch-mismatch");
  expect(result.message).toContain("#7");
  expect(result.message).toContain("2459200.5");
  expect(result.message).toContain("#9");
  expect(result.message).toContain("2459000.5");
  expect(result.message).toContain("Filter the catalogue to one epoch");
});

test("compares two records at the same epoch", () => {
  const result = compareRecords(base, { ...base, id: 2, a: 3.1, e: 0.2 });
  expect(result.ok).toBe(true);
  expect(result.rows.find((row) => row.field === "a").delta).toBeCloseTo(0.4, 6);
  expect(result.rows.find((row) => row.field === "e").delta).toBeCloseTo(0.1, 6);
});

test("refuses when a record has no epoch", () => {
  const result = compareRecords(base, { ...base, id: 3, epoch: null });
  expect(result.ok).toBe(false);
  expect(result.reason).toBe("no-epoch");
});

test("refuses when one side is missing", () => {
  expect(compareRecords(base, null).reason).toBe("missing");
});

test("sameEpoch compares numerically, not by string", () => {
  expect(sameEpoch({ epoch: 2459200.5 }, { epoch: "2459200.5" })).toBe(true);
  expect(sameEpoch({ epoch: 2459200.5 }, { epoch: 2459000.5 })).toBe(false);
});

test("diffRows reports a null delta when a value is missing", () => {
  const rows = diffRows({ ...base, H: null }, base);
  const h = rows.find((row) => row.field === "H");
  expect(h.a).toBeNull();
  expect(h.delta).toBeNull();
});

test("formats a delta in a width a cell can hold", () => {
  expect(formatDelta(0.17071)).toBe("+0.171");
  expect(formatDelta(-4.3312)).toBe("−4.331");
  expect(formatDelta(0)).toBe("0");
  expect(formatDelta(null)).toBe("—");
  expect(formatDelta(1234.5)).toBe("+1.2e+3");
});

test("prints a Julian date with the precision the row exists to show", () => {
  expect(formatEpoch(2459200.5)).toBe("2459200.5");
  expect(formatEpoch(2459000.5)).toBe("2459000.5");
  expect(formatEpoch(null)).toBe("—");
});

test("formats the epoch row of a comparison as a Julian date, not a float", () => {
  const rows = diffRows({ ...base, epoch: 2459200.5 }, { ...base, epoch: 2459200.5 });
  const epochRow = rows.find((row) => row.field === "epoch");
  expect(formatCompareValue(epochRow, "a")).toBe("2459200.5");
  expect(formatCompareValue(epochRow, "b")).toBe("2459200.5");
});
