// Pure two-body geometry helpers used by the 2D orbit schematic.
// Everything here is derived from the element set; nothing is decorative.

export function orbitShape(a, e) {
  const safeA = Number(a);
  const rawE = Number(e);
  if (!Number.isFinite(safeA) || safeA <= 0) return null;
  if (!Number.isFinite(rawE)) return null;
  const safeE = Math.min(Math.max(rawE, 0), 0.999);
  const b = safeA * Math.sqrt(1 - safeE * safeE);
  const c = safeA * safeE;
  return {
    a: safeA,
    e: safeE,
    b,
    c,
    perihelion: safeA * (1 - safeE),
    aphelion: safeA * (1 + safeE),
  };
}

// Position on the ellipse for a true anomaly measured from perihelion.
export function ellipsePoint(shape, trueAnomaly) {
  if (!shape) return null;
  const cos = Math.cos(trueAnomaly);
  const denominator = 1 + shape.e * cos;
  if (denominator === 0) return null;
  const radius = (shape.a * (1 - shape.e * shape.e)) / denominator;
  return { x: radius * cos, y: radius * Math.sin(trueAnomaly), radius };
}

// Map AU coordinates onto an SVG box that fits the aphelion.
export function projectToBox(shape, width, height, padding = 10) {
  if (!shape) return null;
  const span = Math.max(shape.aphelion, 1e-6);
  const scale = Math.min(width / 2 - padding, height / 2 - padding) / span;
  return {
    scale,
    cx: width / 2,
    cy: height / 2,
    toSvg(point) {
      return { x: width / 2 + point.x * scale, y: height / 2 - point.y * scale };
    },
  };
}

// A record is readable when the three elements the console needs are real
// numbers. The API ships numbers, but a partial or corrupt row must not take
// the inspector down with it.
export function isReadableRecord(record) {
  if (!record || typeof record !== "object") return false;
  return ["a", "e", "i"].every((key) => {
    const value = record[key];
    if (value === null || value === undefined || value === "") return false;
    return Number.isFinite(Number(value));
  });
}
