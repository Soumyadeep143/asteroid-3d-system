import { formatAge, formatBytes, formatJulianDate, julianToDate, shortHash } from "./provenance";

test("converts a Julian date to a calendar date", () => {
  expect(formatJulianDate(2459200.5)).toBe("2020-12-17");
  expect(formatJulianDate(2459000.5)).toBe("2020-05-31");
});

test("rejects a Julian date that is not a number", () => {
  expect(julianToDate("not a date")).toBeNull();
  expect(formatJulianDate(undefined)).toBe("—");
});

test("describes age in the largest sensible unit", () => {
  const now = Date.parse("2026-12-14T06:00:00Z");
  expect(formatAge("2026-12-14T05:59:30Z", now)).toBe("30s ago");
  expect(formatAge("2026-12-14T05:30:00Z", now)).toBe("30m ago");
  expect(formatAge("2026-12-14T03:00:00Z", now)).toBe("3h ago");
  expect(formatAge("2026-12-12T06:00:00Z", now)).toBe("2d ago");
  expect(formatAge(null, now)).toBeNull();
});

test("shortens a hash for display without inventing one", () => {
  expect(shortHash("b3d67bbf7a6d174f4b2e78bac0a28ffd")).toBe("b3d67bbf7a6d");
  expect(shortHash(undefined)).toBe("—");
});

test("formats a file size", () => {
  expect(formatBytes(1536)).toBe("2 kB");
  expect(formatBytes(12 * 1024 * 1024)).toBe("12.0 MB");
  expect(formatBytes(0)).toBe("—");
});
