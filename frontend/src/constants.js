// Presentation constants. Orbit-class names and element values come from the API;
// only colours, display labels, class families and planet reference data live here.

export const CLASS_COLORS = {
  MBA: "#5aa9ff",
  Hungaria: "#5fe3c0",
  "Object with perihelion distance < 1.665 AU": "#b48cf2",
  Apollo: "#ffb020",
  Amor: "#ff7aa2",
  Phocaea: "#49c9f0",
  "Jupiter Trojan": "#b6e05a",
  Hilda: "#ff8f4d",
  "Distant Object": "#9fb0c8",
  Aten: "#ff6b6b",
  Atira: "#ffd93d",
};

export const CLASS_LABELS = {
  "Object with perihelion distance < 1.665 AU": "q < 1.665 AU",
};

export const FALLBACK_COLOR = "#8b98ad";

// Families group the eleven orbit classes into the four dynamical settings the
// console illustrates with reference imagery.
export const CLASS_FAMILY = {
  MBA: "belt",
  Hungaria: "belt",
  Phocaea: "belt",
  Hilda: "belt",
  "Object with perihelion distance < 1.665 AU": "belt",
  Apollo: "neo",
  Amor: "neo",
  Aten: "neo",
  Atira: "neo",
  "Jupiter Trojan": "trojan",
  "Distant Object": "distant",
};

export const FAMILY_LABELS = {
  belt: "Main belt",
  neo: "Near-Earth",
  trojan: "Jupiter Trojan",
  distant: "Distant object",
};

export function classColor(name) {
  return CLASS_COLORS[name] || FALLBACK_COLOR;
}

export function classLabel(name) {
  return CLASS_LABELS[name] || name;
}

export function classFamily(name) {
  return CLASS_FAMILY[name] || "belt";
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
  epoch: null,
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
  if (filters.epoch !== null && filters.epoch !== undefined) count += 1;
  return count;
}

export function formatNumber(value, digits = 3) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (typeof value !== "number") return String(value);
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 0.001 || abs >= 100000)) return value.toExponential(2);
  return value.toFixed(digits);
}

export function formatCompact(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return Number(value).toLocaleString("en-US");
}

export const SORT_OPTIONS = [
  { value: "a:asc", label: "a, ascending" },
  { value: "a:desc", label: "a, descending" },
  { value: "e:desc", label: "e, descending" },
  { value: "i:desc", label: "i, descending" },
  { value: "H:asc", label: "H (brightest first)" },
  { value: "id:asc", label: "record id" },
];
