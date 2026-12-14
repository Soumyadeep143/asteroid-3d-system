// Provenance helpers. The dataset ships as a file with its own hash and epoch;
// these turn those into something a reader can check rather than trust.

const UNIX_EPOCH_JD = 2440587.5;

export function julianToDate(jd) {
  const value = Number(jd);
  if (!Number.isFinite(value)) return null;
  return new Date((value - UNIX_EPOCH_JD) * 86400000);
}

export function formatJulianDate(jd) {
  const date = julianToDate(jd);
  if (!date) return "—";
  return date.toISOString().slice(0, 10);
}

export function formatAge(iso, now = Date.now()) {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return null;
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 90) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function shortHash(hash, length = 12) {
  if (!hash || typeof hash !== "string") return "—";
  return hash.slice(0, length);
}

export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "—";
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} kB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}
