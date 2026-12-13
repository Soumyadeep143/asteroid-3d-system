// Keplerian orbit maths used by the 3D scene.
//
// Elements are the JPL export's own columns: a (AU), e, i (deg), Node (deg),
// Peri (argument of perihelion, deg), M (mean anomaly, deg) and n (mean motion,
// deg/day). Nothing here invents a trajectory: positions are the analytic
// two-body solution for the element set the API returned.

const DEG = Math.PI / 180;

export function solveEccentricAnomaly(meanAnomaly, eccentricity, iterations = 6) {
  // Newton-Raphson on Kepler's equation M = E - e sin E.
  let E = eccentricity < 0.8 ? meanAnomaly : Math.PI;
  for (let step = 0; step < iterations; step += 1) {
    const f = E - eccentricity * Math.sin(E) - meanAnomaly;
    const fPrime = 1 - eccentricity * Math.cos(E);
    if (Math.abs(fPrime) < 1e-9) break;
    E -= f / fPrime;
  }
  return E;
}

export function trueAnomaly(meanAnomalyDeg, eccentricity) {
  const M = meanAnomalyDeg * DEG;
  const E = solveEccentricAnomaly(M, eccentricity);
  const cosNu = (Math.cos(E) - eccentricity) / (1 - eccentricity * Math.cos(E));
  const sinNu = (Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(E)) / (1 - eccentricity * Math.cos(E));
  return Math.atan2(sinNu, cosNu);
}

// Position in the ecliptic frame, in AU, for true anomaly nu (radians).
export function positionFromTrueAnomaly(a, e, nu, inclinationDeg, nodeDeg, periDeg) {
  const r = (a * (1 - e * e)) / (1 + e * Math.cos(nu));
  const argLat = nu + periDeg * DEG;
  const node = nodeDeg * DEG;
  const inc = inclinationDeg * DEG;

  const x = r * (Math.cos(node) * Math.cos(argLat) - Math.sin(node) * Math.sin(argLat) * Math.cos(inc));
  const y = r * (Math.sin(node) * Math.cos(argLat) + Math.cos(node) * Math.sin(argLat) * Math.cos(inc));
  const z = r * Math.sin(argLat) * Math.sin(inc);
  return [x, y, z];
}

// Full closed orbit path in AU.
export function orbitPoints(record, segments = 128) {
  const points = [];
  const { a, e, i: inc = 0, asc_node: node = 0, arg_perihelion: peri = 0 } = record;
  for (let step = 0; step <= segments; step += 1) {
    const nu = (step / segments) * Math.PI * 2;
    points.push(positionFromTrueAnomaly(a, e, nu, inc, node, peri));
  }
  return points;
}

// Position at a simulation time measured in days from the element epoch.
export function positionAtDays(record, days) {
  const { a, e, i: inc = 0, asc_node: node = 0, arg_perihelion: peri = 0 } = record;
  const meanMotion = record.mean_motion || 0;
  const meanAnomaly = ((record.mean_anomaly || 0) + meanMotion * days) * DEG;
  const nu = trueAnomaly((meanAnomaly / DEG) % 360, e);
  return positionFromTrueAnomaly(a, e, nu, inc, node, peri);
}

// Ecliptic (x, y, z) in AU -> three.js world units (y up).
export function toScenePosition(position, scale) {
  const [x, y, z] = position;
  return [x * scale, z * scale, -y * scale];
}
