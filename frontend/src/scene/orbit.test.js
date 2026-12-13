import { ellipsePoint, orbitShape, projectToBox } from "./orbit";

describe("orbitShape", () => {
  test("derives semi-minor axis, focus offset and apsides from a and e", () => {
    const shape = orbitShape(2.5, 0.4);
    expect(shape.a).toBeCloseTo(2.5, 6);
    expect(shape.b).toBeCloseTo(2.5 * Math.sqrt(1 - 0.16), 6);
    expect(shape.c).toBeCloseTo(1.0, 6);
    expect(shape.perihelion).toBeCloseTo(1.5, 6);
    expect(shape.aphelion).toBeCloseTo(3.5, 6);
  });

  test("a circular orbit has zero focus offset and equal apsides", () => {
    const shape = orbitShape(1, 0);
    expect(shape.c).toBeCloseTo(0, 9);
    expect(shape.perihelion).toBeCloseTo(1, 9);
    expect(shape.aphelion).toBeCloseTo(1, 9);
  });

  test("rejects non-physical input", () => {
    expect(orbitShape(0, 0.2)).toBeNull();
    expect(orbitShape(-1, 0.2)).toBeNull();
    expect(orbitShape("x", 0.2)).toBeNull();
    expect(orbitShape(1, Number.NaN)).toBeNull();
  });

  test("clamps eccentricity below 1 so the ellipse stays closed", () => {
    const shape = orbitShape(2, 1.4);
    expect(shape.e).toBeCloseTo(0.999, 6);
    expect(shape.aphelion).toBeLessThan(4);
  });
});

describe("ellipsePoint", () => {
  test("true anomaly 0 sits at perihelion and pi at aphelion", () => {
    const shape = orbitShape(3, 0.5);
    const peri = ellipsePoint(shape, 0);
    const apo = ellipsePoint(shape, Math.PI);
    expect(peri.radius).toBeCloseTo(1.5, 6);
    expect(apo.radius).toBeCloseTo(4.5, 6);
    expect(peri.x).toBeCloseTo(1.5, 6);
    expect(apo.x).toBeCloseTo(-4.5, 6);
  });

  test("the conic equation holds for a mid-orbit angle", () => {
    const shape = orbitShape(2, 0.3);
    const point = ellipsePoint(shape, 1.1);
    const expected = (shape.a * (1 - shape.e ** 2)) / (1 + shape.e * Math.cos(1.1));
    expect(point.radius).toBeCloseTo(expected, 6);
  });
});

describe("projectToBox", () => {
  test("keeps the aphelion inside the box and centres the focus", () => {
    const shape = orbitShape(2, 0.5);
    const box = projectToBox(shape, 320, 200, 10);
    const apo = box.toSvg(ellipsePoint(shape, Math.PI));
    expect(apo.x).toBeGreaterThanOrEqual(0);
    expect(apo.x).toBeLessThanOrEqual(320);
    expect(apo.y).toBeCloseTo(100, 6);
  });
});
