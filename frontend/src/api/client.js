// Thin client for the FastAPI service. The base URL comes from the build
// environment so the same bundle works locally and on Vercel.

const RAW_BASE = process.env.REACT_APP_API_BASE_URL || "http://localhost:8000";

export const API_BASE = RAW_BASE.replace(/\/+$/, "");
export const API_BASE_CONFIGURED = Boolean(process.env.REACT_APP_API_BASE_URL);

export class ApiError extends Error {
  constructor(message, { status, url, kind } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.url = url;
    this.kind = kind || "unknown";
  }
}

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") return;
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== null && item !== undefined && item !== "") search.append(key, String(item));
      });
      return;
    }
    search.append(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

export async function apiFetch(path, { method = "GET", body, signal, timeoutMs = 20000 } = {}) {
  const url = `${API_BASE}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) signal.addEventListener("abort", onAbort, { once: true });

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
    if (error.name === "AbortError") {
      throw new ApiError(`The prediction API did not answer within ${Math.round(timeoutMs / 1000)}s.`, {
        url,
        kind: "timeout",
      });
    }
    throw new ApiError(`Could not reach the API at ${API_BASE}. It may be starting up or offline.`, {
      url,
      kind: "network",
    });
  }
  clearTimeout(timer);
  if (signal) signal.removeEventListener("abort", onAbort);

  if (!response.ok) {
    let detail = "";
    try {
      const payload = await response.json();
      detail = typeof payload.detail === "string" ? payload.detail : JSON.stringify(payload.detail || payload);
    } catch (error) {
      detail = "";
    }
    throw new ApiError(detail || `The API returned HTTP ${response.status}.`, {
      url,
      status: response.status,
      kind: "http",
    });
  }
  return response.json();
}

export const getHealth = () => apiFetch("/health", { timeoutMs: 10000 });

export const getSummary = () => apiFetch("/api/dataset/summary");

export const getModelCard = () => apiFetch("/api/model");

export const getAsteroid = (id) => apiFetch(`/api/asteroids/${id}`);

export const getHistory = (limit = 10) => apiFetch(`/api/predictions/history${buildQuery({ limit })}`);

export function listAsteroids({
  limit,
  offset,
  q,
  classes,
  aMin,
  aMax,
  eMin,
  eMax,
  iMin,
  iMax,
  neo,
  pha,
  epoch,
  sort,
  order,
  signal,
} = {}) {
  const query = buildQuery({
    limit,
    offset,
    q,
    orbit_class: classes,
    a_min: aMin,
    a_max: aMax,
    e_min: eMin,
    e_max: eMax,
    i_min: iMin,
    i_max: iMax,
    neo: neo ? "true" : undefined,
    pha: pha ? "true" : undefined,
    epoch,
    sort,
    order,
  });
  return apiFetch(`/api/asteroids${query}`, { signal });
}

export function predict({ a, e, i }, { signal } = {}) {
  return apiFetch("/api/predict", { method: "POST", body: { a, e, i }, signal, timeoutMs: 25000 });
}

// JPL SBDB designation lookup. On demand, one record or one search term at a
// time: the bundled dataset has no names, and the SBDB sends no CORS headers,
// so both calls go through our own API.
export function matchDesignation({ a, e, i, tolerance }, { signal } = {}) {
  return apiFetch(`/api/sbdb/match${buildQuery({ a, e, i, tolerance })}`, { signal, timeoutMs: 25000 });
}

export function searchDesignation(q, { signal } = {}) {
  return apiFetch(`/api/sbdb/search${buildQuery({ q })}`, { signal, timeoutMs: 25000 });
}
