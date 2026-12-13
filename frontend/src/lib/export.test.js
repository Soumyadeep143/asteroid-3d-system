import { toCsv, toJson } from "./export";

const sample = [
  { id: 1, orbit_class: "Amor", a: 1.69, e: 0.31, i: 22.9, neo: 1, pha: 0, epoch: 2459200.5 },
  { id: 2, orbit_class: "Object with perihelion distance < 1.665 AU", a: 2, e: 0.1, i: 5, neo: 0, pha: 1, epoch: 2459200.5 },
];

describe("export", () => {
  test("csv has a header row and one row per record", () => {
    const csv = toCsv(sample);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("record_id,orbit_class,semi_major_axis_au,eccentricity,inclination_deg,perihelion_au,aphelion_au,absolute_magnitude_h,neo,pha,over_1km,element_epoch_jd");
    expect(lines).toHaveLength(3);
    expect(lines[1].startsWith("1,Amor,1.69,0.31,22.9")).toBe(true);
  });

  test("quotes a value containing a comma", () => {
    const csv = toCsv([{ id: 3, orbit_class: "Hilda, outer belt", a: 4 }]);
    expect(csv.split("\n")[1]).toContain('"Hilda, outer belt"');
  });

  test("json uses the same column names as the csv header", () => {
    const rows = JSON.parse(toJson(sample));
    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0])).toContain("semi_major_axis_au");
    expect(rows[0].record_id).toBe(1);
    expect(rows[1].orbit_class).toMatch(/perihelion/);
  });

  test("missing fields become empty cells and nulls, not 'undefined'", () => {
    const csv = toCsv([{ id: 9 }]);
    expect(csv.split("\n")[1].startsWith("9,,,")).toBe(true);
    expect(csv).not.toContain("undefined");
    expect(JSON.parse(toJson([{ id: 9 }]))[0].semi_major_axis_au).toBeNull();
  });
});
