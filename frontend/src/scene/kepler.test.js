import { orbitPoints, positionAtDays, positionFromTrueAnomaly, solveEccentricAnomaly, toScenePosition, trueAnomaly } from "./kepler";

const record = {
  a: 1.6948,
  e: 0.3182,
  i: 22.9964,
  asc_node: 100.557,
  arg_perihelion: 254.743,
  mean_anomaly: 307.6,
  mean_motion: 0.4467,
};

test("solves Kepler's equation to a consistent eccentric anomaly", () => {
  const eccentricity = 0.3182;
  const meanAnomaly = 1.1;
  const E = solveEccentricAnomaly(meanAnomaly, eccentricity);
  expect(E - eccentricity * Math.sin(E)).toBeCloseTo(meanAnomaly, 6);
});

test("a circular orbit keeps a constant radius", () => {
  for (let step = 0; step < 8; step += 1) {
    const nu = (step / 8) * Math.PI * 2;
    const [x, y, z] = positionFromTrueAnomaly(2, 0, nu, 0, 0, 0);
    expect(Math.sqrt(x * x + y * y + z * z)).toBeCloseTo(2, 6);
  }
});

test("perihelion distance equals a(1 - e)", () => {
  const [x, y, z] = positionFromTrueAnomaly(1.6948, 0.3182, 0, 0, 0, 0);
  expect(Math.sqrt(x * x + y * y + z * z)).toBeCloseTo(1.6948 * (1 - 0.3182), 6);
});

test("inclination lifts an orbit out of the ecliptic plane", () => {
  const flat = positionFromTrueAnomaly(2, 0.2, Math.PI / 2, 0, 0, 0);
  const tilted = positionFromTrueAnomaly(2, 0.2, Math.PI / 2, 45, 0, 0);
  expect(flat[2]).toBeCloseTo(0, 6);
  expect(Math.abs(tilted[2])).toBeGreaterThan(0.5);
});

test("orbit points form a closed loop", () => {
  const points = orbitPoints(record, 64);
  expect(points).toHaveLength(65);
  const [firstX, firstY, firstZ] = points[0];
  const [lastX, lastY, lastZ] = points[points.length - 1];
  expect(lastX).toBeCloseTo(firstX, 6);
  expect(lastY).toBeCloseTo(firstY, 6);
  expect(lastZ).toBeCloseTo(firstZ, 6);
});

test("propagation advances along the orbit and stays inside the apsides", () => {
  const start = positionAtDays(record, 0);
  const later = positionAtDays(record, 120);
  expect(start).not.toEqual(later);
  const radius = Math.sqrt(later[0] ** 2 + later[1] ** 2 + later[2] ** 2);
  expect(radius).toBeGreaterThanOrEqual(record.a * (1 - record.e) - 1e-6);
  expect(radius).toBeLessThanOrEqual(record.a * (1 + record.e) + 1e-6);
});

test("scene mapping puts ecliptic z on the three.js up axis", () => {
  expect(toScenePosition([1, 0, 0], 10)).toEqual([10, 0, -0]);
  expect(toScenePosition([0, 0, 1], 10)).toEqual([0, 10, -0]);
  expect(toScenePosition([0, 1, 0], 10)).toEqual([0, 0, -10]);
});

test("true anomaly stays inside the orbit for an eccentric case", () => {
  const nu = trueAnomaly(90, 0.7);
  expect(Number.isFinite(nu)).toBe(true);
  expect(Math.abs(nu)).toBeLessThanOrEqual(Math.PI + 1e-9);
});
