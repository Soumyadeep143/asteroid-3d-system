// Export the current filtered view. CSV and JSON carry the same fields the
// catalogue table shows, so an export can be checked against the screen.

export const EXPORT_COLUMNS = [
  ["id", "record_id"],
  ["orbit_class", "orbit_class"],
  ["a", "semi_major_axis_au"],
  ["e", "eccentricity"],
  ["i", "inclination_deg"],
  ["perihelion_distance", "perihelion_au"],
  ["aphelion_distance", "aphelion_au"],
  ["H", "absolute_magnitude_h"],
  ["neo", "neo"],
  ["pha", "pha"],
  ["one_km_neo", "over_1km"],
  ["epoch", "element_epoch_jd"],
];

function cell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(items, columns = EXPORT_COLUMNS) {
  const header = columns.map(([, label]) => label).join(",");
  const rows = items.map((item) => columns.map(([field]) => cell(item[field])).join(","));
  return [header, ...rows].join("\n");
}

export function toJson(items, columns = EXPORT_COLUMNS) {
  return JSON.stringify(
    items.map((item) => {
      const row = {};
      columns.forEach(([field, label]) => {
        row[label] = item[field] === undefined ? null : item[field];
      });
      return row;
    }),
    null,
    2
  );
}

export function downloadFile(filename, content, mime) {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
