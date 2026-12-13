import React, { useEffect, useState } from "react";
import { matchDesignation } from "../api/client";

const TOLERANCE = 0.001;

function fmt(value, digits) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : String(value);
}

// The dataset carries orbital elements only. This block asks JPL's Small-Body
// Database whether exactly one object sits inside a stated tolerance of this
// record's a, e and i. It never guesses: a record that cannot be resolved to a
// single SBDB object keeps its row index and says why.
export default function DesignationBlock({ record }) {
  const [state, setState] = useState({ status: "idle" });

  useEffect(() => {
    if (!record || !Number.isFinite(record.a) || !Number.isFinite(record.e) || !Number.isFinite(record.i)) {
      setState({ status: "idle" });
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    setState({ status: "loading" });
    matchDesignation(
      { a: record.a, e: record.e, i: record.i, tolerance: TOLERANCE },
      { signal: controller.signal }
    )
      .then((data) => {
        if (!cancelled) setState({ status: "done", data });
      })
      .catch((error) => {
        if (!cancelled) setState({ status: "error", message: error.message });
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [record]);

  const data = state.data;
  const object = data && data.object;

  return (
    <section className="detail__section detail__section--designation" aria-live="polite">
      <h3 className="subhead">JPL designation (on demand)</h3>

      {state.status === "loading" ? <p className="hint">Asking JPL SBDB for record #{record.id}...</p> : null}

      {state.status === "error" ? (
        <p className="hint">
          JPL SBDB could not be reached ({state.message}). The record keeps its row index; nothing is inferred.
        </p>
      ) : null}

      {data && data.status === "matched" ? (
        <>
          <p className="detail__designation">
            <strong>{object.full_name || object.name || object.pdes}</strong>
            {object.orbit_class ? <span className="flag">{object.orbit_class}</span> : null}
          </p>
          <div className="table-wrap">
            <table className="data-table data-table--compact">
              <caption className="sr-only">JPL SBDB elements and the difference from this record</caption>
              <thead>
                <tr>
                  <th scope="col">Element</th>
                  <th scope="col">This record</th>
                  <th scope="col">SBDB</th>
                  <th scope="col">Δ</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["a (au)", record.a, object.sbdb_elements.a, (object.deltas || {}).a, 4],
                  ["e", record.e, object.sbdb_elements.e, (object.deltas || {}).e, 4],
                  ["i (°)", record.i, object.sbdb_elements.i, (object.deltas || {}).i, 3],
                ].map(([label, mine, theirs, delta, digits]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td className="num">{fmt(mine, digits)}</td>
                    <td className="num">{theirs === undefined ? "—" : theirs}</td>
                    <td className="num">{delta === null || delta === undefined ? "—" : delta.toExponential(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Matched on a, e and i inside ±{TOLERANCE} — one object, no near-neighbour. SBDB epoch{" "}
            {object.sbdb_elements.epoch}; this record&apos;s epoch is its own, so small differences are expected. The
            name comes from JPL, not from this dataset.
          </p>
        </>
      ) : null}

      {data && data.status === "ambiguous" ? (
        <p className="hint">
          {data.reason}. This record keeps its row index #{record.id} rather than borrowing a neighbour&apos;s name.
        </p>
      ) : null}

      {data && data.status === "unresolved" ? (
        <p className="hint">
          No unique SBDB object sits inside ±{data.tolerance} of this record&apos;s a, e and i, so no name is claimed.
          The dataset&apos;s elements come from a different solution epoch than SBDB&apos;s current one, so most records
          stay unresolved by design.
        </p>
      ) : null}

      {data ? (
        <p className="hint hint--faint">
          Source: {data.source}.{" "}
          {data.cached ? "Served from the API cache." : "Fetched just now and cached on the API."}
        </p>
      ) : null}
    </section>
  );
}
