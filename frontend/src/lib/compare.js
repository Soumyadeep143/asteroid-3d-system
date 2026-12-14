// Comparing two records. A comparison is only meaningful when both element sets
// belong to the same epoch: the same object's elements at two epochs are two
// different solutions, so differences between them are not differences between
// objects. This refuses rather than warns.

const EPOCH_FIELD = "epoch";

// The unit lives in the row label, not in every cell: three columns of numbers
// each carrying a unit string is what pushed the delta column past the edge.
// Short labels with the unit: a long label in a narrow column is ellipsized,
// and an ellipsized row label is as unhelpful as an ellipsized number. The
// symbols are spelled out in the hint above the table.
const FIELDS = [
  ["a", "a (AU)", "", 4],
  ["e", "e", "", 4],
  ["i", "i (°)", "", 2],
  ["perihelion_distance", "q (AU)", "", 3],
  ["aphelion_distance", "Q (AU)", "", 3],
  ["orbital_period", "Period (yr)", "", 2],
  ["H", "H", "", 2],
  ["epoch", "Epoch (JD)", "", 1],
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

// The delta column has one job: show the size of a difference in a width a
// table cell can hold. Four significant figures at most, signed, and an
// exponent only when the number is far from 1.
export function formatDelta(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const number = Number(value);
  if (number === 0) return "0";
  const sign = number > 0 ? "+" : "−";
  const abs = Math.abs(number);
  if (abs >= 1000 || abs < 0.001) return sign + abs.toExponential(1);
  const digits = abs >= 100 ? 1 : abs >= 10 ? 2 : 3;
  return sign + abs.toFixed(digits);
}

// Julian dates are seven figures with a half-day; three significant figures
// (2.46e+6) hides the very thing the row exists to show.
export function formatEpoch(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return Number(value).toFixed(1);
}

export function formatCompareValue(row, side) {
  const value = row[side];
  if (value === null || value === undefined) return "—";
  if (row.field === EPOCH_FIELD) return formatEpoch(value);
  return value.toFixed(row.digits);
}

export const COMPARE_FIELDS = FIELDS;
