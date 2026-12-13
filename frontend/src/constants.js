// Presentation constants. Orbit-class names and element values come from the API;
// only colours, display labels and planet reference data live here.

export const CLASS_COLORS = {
  MBA: "#4f9cf9",
  Hungaria: "#6ee7b7",
  "Object with perihelion distance < 1.665 AU": "#c084fc",
  Apollo: "#f59e0b",
  Amor: "#f472b6",
  Phocaea: "#38bdf8",
  "Jupiter Trojan": "#a3e635",
  Hilda: "#fb923c",
  "Distant Object": "#94a3b8",
  Aten: "#f87171",
  Atira: "#facc15",
};

export const CLASS_LABELS = {
  "Object with perihelion distance < 1.665 AU": "q < 1.665 AU",
};

export const FALLBACK_COLOR = "#8b949e";

export function classColor(name) {
  return CLASS_COLORS[name] || FALLBACK_COLOR;
}

export function classLabel(name) {
  return CLASS_LABELS[name] || name;
}

// Nominal semi-major axes in AU. Distances are true to scale in the scene;
// the planet markers themselves are drawn small and are not to scale.
export const PLANETS = [
  { name: "Mercury", a: 0.387, color: "#b8b8b8" },
  { name: "Venus", a: 0.723, color: "#e8c07d" },
  { name: "Earth", a: 1.0, color: "#5b9bd5" },
  { name: "Mars", a: 1.524, color: "#d97757" },
  { name: "Jupiter", a: 5.203, color: "#d9a066" },
  { name: "Saturn", a: 9.537, color: "#cbbf8a" },
  { name: "Uranus", a: 19.19, color: "#8fd3d3" },
  { name: "Neptune", a: 30.07, color: "#6b83d6" },
];

export const AU_SCALE = 14; // scene units per astronomical unit
export const REFERENCE_RINGS = [1, 2, 5, 10, 30];

export const DEFAULT_FILTERS = {
  q: "",
  classes: [],
  aMin: 0.5,
  aMax: 6,
  eMin: 0,
  eMax: 1,
  iMin: 0,
  iMax: 180,
  neo: false,
  pha: false,
};

export const PAGE_SIZE = 50;

export function countActiveFilters(filters, ranges) {
  let count = 0;
  if (filters.q.trim()) count += 1;
  if (filters.classes.length) count += 1;
  if (ranges) {
    if (filters.aMin > ranges.a.min || filters.aMax < ranges.a.max) count += 1;
    if (filters.eMin > ranges.e.min || filters.eMax < ranges.e.max) count += 1;
    if (filters.iMin > ranges.i.min || filters.iMax < ranges.i.max) count += 1;
  }
  if (filters.neo) count += 1;
  if (filters.pha) count += 1;
  return count;
}

export function formatNumber(value, digits = 3) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (typeof value !== "number") return String(value);
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 0.001 || abs >= 100000)) return value.toExponential(2);
  return value.toFixed(digits);
}
