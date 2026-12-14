// Comparing two records. A comparison is only meaningful when both element sets
// belong to the same epoch: the same object's elements at two epochs are two
// different solutions, so differences between them are not differences between
// objects. This refuses rather than warns.

const FIELDS = [
  ["a", "Semi-major axis", "AU", 5],
  ["e", "Eccentricity", "", 5],
  ["i", "Inclination", "°", 3],
  ["perihelion_distance", "Perihelion q", "AU", 4],
  ["aphelion_distance", "Aphelion Q", "AU", 4],
  ["orbital_period", "Orbital period", "yr", 3],
  ["H", "Absolute mag. H", "", 2],
  ["epoch", "Element epoch (JD)", "", 1],
];

function hasEpoch(record) {
  if (!record) return false;
  const value = record.epoch;
  if (value === null || value === undefined || value === "") return false;
  return Number.isFinite(Number(value));
}

export function sameEpoch(a, b) {
  return hasEpoch(a) && hasEpoch(b) && Number(a.epoch) === Number(b.epoch);
}

export function diffRows(a, b, fields = FIELDS) {
  return fields.map(([field, label, unit, digits]) => {
    const raw = [a[field], b[field]];
    const values = raw.map((value) =>
      value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value)
    );
    const both = values[0] !== null && values[1] !== null;
    return {
      field,
      label,
      unit,
      digits,
      a: values[0],
      b: values[1],
      delta: both ? values[1] - values[0] : null,
    };
  });
}

export function compareRecords(a, b) {
  if (!a || !b) {
    return { ok: false, reason: "missing", message: "Pick two records to compare." };
  }
  if (!hasEpoch(a) || !hasEpoch(b)) {
    return {
      ok: false,
      reason: "no-epoch",
      message: "One of these records has no element epoch, so the two cannot be compared.",
    };
  }
  if (!sameEpoch(a, b)) {
    return {
      ok: false,
      reason: "epoch-mismatch",
      epochA: Number(a.epoch),
      epochB: Number(b.epoch),
      message:
        `Record #${a.id} carries elements at epoch ${a.epoch} and record #${b.id} at epoch ${b.epoch}. ` +
        "Elements at different epochs are different solutions, so a difference between them would not be a " +
        "difference between the objects. Filter the catalogue to one epoch and pick both records from it, " +
        "or compare each record against another at its own epoch.",
    };
  }
  return { ok: true, rows: diffRows(a, b), epoch: Number(a.epoch) };
}

export const COMPARE_FIELDS = FIELDS;
