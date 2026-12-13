import React from "react";
import { classColor, classLabel, formatNumber } from "../constants";
import { EmptyBlock } from "./States";

const ELEMENT_ROWS = [
  ["a", "Semi-major axis", "AU", 5],
  ["e", "Eccentricity", "", 5],
  ["i", "Inclination", "°", 3],
  ["asc_node", "Ascending node", "°", 3],
  ["arg_perihelion", "Arg. of perihelion", "°", 3],
  ["mean_anomaly", "Mean anomaly", "°", 3],
  ["mean_motion", "Mean motion", "°/day", 5],
  ["orbital_period", "Orbital period", "yr", 3],
  ["perihelion_distance", "Perihelion q", "AU", 4],
  ["aphelion_distance", "Aphelion Q", "AU", 4],
  ["H", "Absolute mag. H", "", 2],
  ["num_obs", "Observations", "", 0],
];

export default function DetailPanel({ record, onFocus, onUseForPrediction }) {
  if (!record) {
    return (
      <div className="panel__body">
        <EmptyBlock
          title="No object selected"
          detail="Pick a record from the catalog or click a marker in the scene to inspect its elements."
        />
      </div>
    );
  }

  const flags = [
    record.neo === 1 && "NEO",
    record.pha === 1 && "PHA",
    record.one_km_neo === 1 && ">1 km",
  ].filter(Boolean);

  return (
    <div className="panel__body">
      <section className="section">
        <div className="section__head">
          <h2 className="section__title">Record #{record.id}</h2>
          <span className="badge" style={{ color: classColor(record.orbit_class), borderColor: classColor(record.orbit_class) }}>
            {classLabel(record.orbit_class)}
          </span>
        </div>
        <p className="record__fullclass" title={record.orbit_class}>
          {record.orbit_class}
        </p>
        <div className="flags">
          {flags.length ? (
            flags.map((flag) => (
              <span key={flag} className="flag">
                {flag}
              </span>
            ))
          ) : (
            <span className="flag flag--muted">No NEO / PHA flags</span>
          )}
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={() => onFocus(record)}>
            Focus in scene
          </button>
          <button type="button" className="btn btn--primary" onClick={() => onUseForPrediction(record)}>
            Classify these elements
          </button>
        </div>
      </section>

      <section className="section">
        <h2 className="section__title">Orbital elements</h2>
        <table className="elements">
          <tbody>
            {ELEMENT_ROWS.map(([field, label, unit, digits]) => (
              <tr key={field}>
                <th scope="row">{label}</th>
                <td>
                  {formatNumber(record[field], digits)}
                  {unit ? <span className="elements__unit"> {unit}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint">
          Elements as shipped in the dataset export. The orbit drawn in the scene is the two-body solution for this
          element set.
        </p>
      </section>
    </div>
  );
}
