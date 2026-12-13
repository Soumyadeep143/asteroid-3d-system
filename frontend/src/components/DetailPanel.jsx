import React from "react";
import { REFERENCE_BY_FAMILY } from "../assets/references";
import { classColor, classFamily, classLabel, formatNumber } from "../constants";
import { isReadableRecord } from "../scene/orbit";
import DesignationBlock from "./DesignationBlock";
import Figure from "./Figure";
import OrbitSchematic from "./OrbitSchematic";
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
  ["epoch", "Element epoch (JD)", "", 1],
];

export default function DetailPanel({ record, onFocus, onUseForPrediction, variant = "rail" }) {
  if (!record) {
    return (
      <div className="detail detail--empty">
        <EmptyBlock
          title="No object selected"
          detail="Pick a record from the catalogue, or click a marker in the scene, to inspect its elements."
        />
      <section className="detail__section detail__section--designation">
        <h3 className="subhead">JPL designation (on demand)</h3>
        <p className="hint">
          Select a record to look its designation up in JPL&apos;s Small-Body Database. The dataset itself carries no
          names.
        </p>
      </section>
      </div>
    );
  }

  if (!isReadableRecord(record)) {
    return (
      <div className="detail detail--empty">
        <EmptyBlock
          title="This record could not be read"
          detail={`The API returned record #${record.id} without a usable a, e or i, so its orbit cannot be drawn. Other records are unaffected.`}
        />
      <section className="detail__section detail__section--designation">
        <h3 className="subhead">JPL designation (on demand)</h3>
        <p className="hint">
          Select a record to look its designation up in JPL&apos;s Small-Body Database. The dataset itself carries no
          names.
        </p>
      </section>
      </div>
    );
  }

  const family = classFamily(record.orbit_class);
  const reference = REFERENCE_BY_FAMILY[family];
  const flags = [record.neo === 1 && "NEO", record.pha === 1 && "PHA", record.one_km_neo === 1 && ">1 km"].filter(
    Boolean
  );

  return (
    <article className={`detail detail--${variant}`}>
      <header className="detail__head">
        <div>
          <span className="detail__eyebrow">Record</span>
          <h2 className="detail__title">#{record.id}</h2>
        </div>
        <span className="class-tag class-tag--lg" style={{ "--tag": classColor(record.orbit_class) }}>
          {classLabel(record.orbit_class)}
        </span>
      </header>

      <p className="detail__fullclass">{record.orbit_class}</p>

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

      <div className="detail__actions">
        <button type="button" className="btn" onClick={() => onFocus(record)}>
          Focus in scene
        </button>
        <button type="button" className="btn btn--primary" onClick={() => onUseForPrediction(record)}>
          Classify these elements
        </button>
      </div>

      <OrbitSchematic record={record} />

      {variant === "page" ? (
        <Figure
          image={{
            ...reference,
            caption: `${reference.caption} Shown as a reference body for the ${classLabel(
              record.orbit_class
            )} family, not as an image of record #${record.id}.`,
          }}
          ratio="16 / 9"
        />
      ) : null}

      <section className="detail__section">
        <h3 className="subhead">Orbital elements</h3>
        <div className="table-wrap">
          <table className="data-table data-table--compact elements">
            <caption className="sr-only">Orbital elements for record {record.id}</caption>
            <tbody>
              {ELEMENT_ROWS.map(([field, label, unit, digits]) => (
                <tr key={field}>
                  <th scope="row">{label}</th>
                  <td className="num">
                    {formatNumber(record[field], digits)}
                    {unit ? <span className="elements__unit"> {unit}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">
          Elements and epoch as shipped in the JPL export; the epoch is the Julian date the elements refer to. The
          orbit drawn above is the two-body solution for this element set at that epoch — it is not an ephemeris and
          does not model perturbations.
        </p>
      </section>

      <DesignationBlock record={record} />
    </article>
  );
}
