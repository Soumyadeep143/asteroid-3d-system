// The console's state lives in the URL hash so a view can be linked, bookmarked
// and reloaded. Only what a person would want to share is encoded: the view,
// the filters, the page, the sort and the selected record.

import { DEFAULT_FILTERS } from "../constants";

export const VIEWS = ["orrery", "catalog", "classifier", "method"];

const NUMBER_KEYS = ["aMin", "aMax", "eMin", "eMax", "iMin", "iMax"];

export function parseHash(hash) {
  const raw = String(hash || "").replace(/^#\/?/, "");
  if (!raw) return null;
  const [viewPart, queryPart] = raw.split("?");
  const view = VIEWS.includes(viewPart) ? viewPart : "orrery";
  const params = new URLSearchParams(queryPart || "");
  const filters = { ...DEFAULT_FILTERS };
  const state = { view, filters, page: 0, sort: { field: "a", order: "asc" }, id: null };

  const q = params.get("q");
  if (q) filters.q = q;
  const classes = params.get("cls");
  if (classes) filters.classes = classes.split(",").filter(Boolean);
  for (const key of NUMBER_KEYS) {
    const value = params.get(key);
    if (value !== null && value !== "" && Number.isFinite(Number(value))) filters[key] = Number(value);
  }
  if (params.get("neo") === "1") filters.neo = true;
  if (params.get("pha") === "1") filters.pha = true;
  const epoch = Number(params.get("epoch"));
  if (Number.isFinite(epoch) && epoch > 0) filters.epoch = epoch;

  const page = Number(params.get("page"));
  if (Number.isInteger(page) && page > 0) state.page = page;

  const sortField = params.get("sort");
  const sortOrder = params.get("order");
  if (sortField) state.sort = { field: sortField, order: sortOrder === "desc" ? "desc" : "asc" };

  const id = Number(params.get("id"));
  if (Number.isInteger(id) && id >= 0) state.id = id;

  return state;
}

export function buildHash({ view, filters, page, sort, id }) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.classes.length) params.set("cls", filters.classes.join(","));
  for (const key of NUMBER_KEYS) {
    if (filters[key] !== DEFAULT_FILTERS[key]) params.set(key, String(filters[key]));
  }
  if (filters.neo) params.set("neo", "1");
  if (filters.pha) params.set("pha", "1");
  if (filters.epoch !== null && filters.epoch !== undefined) params.set("epoch", String(filters.epoch));
  if (page > 0) params.set("page", String(page));
  if (sort && (sort.field !== "a" || sort.order !== "asc")) {
    params.set("sort", sort.field);
    params.set("order", sort.order);
  }
  if (id !== null && id !== undefined) params.set("id", String(id));
  const query = params.toString();
  return `#${view}${query ? `?${query}` : ""}`;
}
