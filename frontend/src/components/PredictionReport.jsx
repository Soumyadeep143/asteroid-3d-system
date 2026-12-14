import React from "react";
import { classColor, classLabel, formatNumber } from "../constants";
import ConfidenceGauge from "./ConfidenceGauge";

function Bars({ rows, valueKey, formatValue }) {
  const max = Math.max(...rows.map((row) => row[valueKey]), 0.0001);
  return (
    <ul className="bars">
      {rows.map((row) => (
        <li key={row.orbit_class}>
          <span className="bars__label" title={row.orbit_class}>
            {classLabel(row.orbit_class)}
          </span>
          <span className="bars__track">
            <span
              className="bars__fill"
              style={{
                width: `${Math.max((row[valueKey] / max) * 100, 1)}%`,
                background: classColor(row.orbit_class),
              }}
            />
          </span>
          <span className="bars__value">{formatValue(row[valueKey])}</span>
        </li>
      ))}
    </ul>
  );
}

export default function PredictionReport({ result, variant = "full" }) {
  if (!result) return null;
  const top = result.prediction;
  const probabilities = result.probabilities.slice(0, variant === "compact" ? 4 : 11);
  const evidence = result.evidence;
  const full = variant === "full";

  return (
    <div className={`report report--${variant}`} aria-live="polite">
      <div className="report__head">
        <ConfidenceGauge value={top.confidence} orbitClass={top.orbit_class} />
        <div className="report__verdict">
          <span className="report__eyebrow">Model prediction · not an authoritative determination</span>
          <span className="report__class" style={{ color: classColor(top.orbit_class) }}>
            {classLabel(top.orbit_class)}
          </span>
          <span className="report__fullclass">{top.orbit_class}</span>
          <p className="report__note">
            Confidence is the share of the forest's 120 trees that voted for this class, not a calibrated probability
            of being correct.
          </p>
          <p className="report__note">
            This class comes from a Random Forest reading only a, e and i. It is not an orbital determination and does
            not replace one: an authoritative designation and element set comes from JPL&apos;s Small-Body Database,
            which this console can look up on request for a record.
          </p>
          {full ? (
            <p className="report__note">
              No calibration is fitted: no reliability curve and no conformal interval, so a 93% vote share does not
              mean 93% of predictions like this one are right. The held-out accuracy and per-class scores below are the
              only measured reliability figures.
            </p>
          ) : null}
        </div>
      </div>

      {result.out_of_distribution && result.out_of_distribution.is_ood ? (
        <div className="callout callout--warn" role="status">
          <strong>Outside the training distribution.</strong>
          <ul>
            {result.out_of_distribution.messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <h3 className="subhead">Class probabilities</h3>
      <Bars rows={probabilities} valueKey="probability" formatValue={(value) => `${(value * 100).toFixed(1)}%`} />

      {full ? (
        <>
          <h3 className="subhead">Neighbour evidence</h3>
          {evidence && evidence.available ? (
            <>
              <p className="hint">
                The {evidence.k} nearest training records in standardised (a, e, i) space, inside radius{" "}
                {evidence.radius}. This is the data the vote actually sits on.
              </p>
              <Bars
                rows={evidence.class_distribution.slice(0, 6)}
                valueKey="share"
                formatValue={(value) => `${(value * 100).toFixed(0)}%`}
              />
              <div className="table-wrap">
                <table className="data-table data-table--compact">
                  <caption className="sr-only">Closest training records to the query point</caption>
                  <thead>
                    <tr>
                      <th scope="col">id</th>
                      <th scope="col">a</th>
                      <th scope="col">e</th>
                      <th scope="col">i</th>
                      <th scope="col">class</th>
                      <th scope="col">d</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evidence.nearest.map((row) => (
                      <tr key={row.id}>
                        <td data-label="id">#{row.id}</td>
                        <td data-label="a">{formatNumber(row.a, 3)}</td>
                        <td data-label="e">{formatNumber(row.e, 3)}</td>
                        <td data-label="i">{formatNumber(row.i, 1)}</td>
                        <td data-label="class" title={row.orbit_class}>
                          {classLabel(row.orbit_class)}
                        </td>
                        <td data-label="d">{formatNumber(row.distance, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="hint">Neighbour evidence is unavailable for this request.</p>
          )}
          {result.model ? (
            <p className="hint">
              Model {result.model.model_version} · {result.model.algorithm} · trained on{" "}
              {result.model.training_rows ? result.model.training_rows.toLocaleString() : "?"} rows · test accuracy{" "}
              {formatNumber(result.model.accuracy * 100, 2)}% · logged {result.logged ? "yes" : "no"}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
