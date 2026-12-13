import React, { useEffect, useMemo, useState } from "react";
import { predict } from "../api/client";
import { classColor, classLabel, formatNumber } from "../constants";
import { ErrorBlock, LoadingBlock } from "./States";

const EMPTY_INPUT = { a: "", e: "", i: "" };

function numberOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export default function PredictionPanel({ seed, modelCard }) {
  const [inputs, setInputs] = useState(EMPTY_INPUT);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    if (!seed) return;
    setInputs({ a: String(seed.a), e: String(seed.e), i: String(seed.i) });
    setStatus("idle");
    setResult(null);
    setError(null);
  }, [seed]);

  const validation = useMemo(() => {
    const a = numberOrNull(inputs.a);
    const e = numberOrNull(inputs.e);
    const i = numberOrNull(inputs.i);
    if (a === null || e === null || i === null) return { ok: false, reason: "Enter a, e and i." };
    if (a <= 0) return { ok: false, reason: "Semi-major axis must be positive." };
    if (e < 0 || e >= 1) return { ok: false, reason: "Eccentricity must be between 0 and 1." };
    if (i < 0 || i > 180) return { ok: false, reason: "Inclination must be between 0° and 180°." };
    return { ok: true, values: { a, e, i } };
  }, [inputs]);

  const run = async () => {
    if (!validation.ok) return;
    setStatus("loading");
    setError(null);
    try {
      const data = await predict(validation.values);
      setResult(data);
      setStatus("success");
    } catch (requestError) {
      setError(requestError);
      setStatus("error");
    }
  };

  const update = (field) => (event) => setInputs((current) => ({ ...current, [field]: event.target.value }));

  return (
    <div className="panel__body">
      <section className="section">
        <div className="section__head">
          <h2 className="section__title">Classifier</h2>
          {modelCard && modelCard.data ? (
            <span className="section__meta" title={`Trained ${modelCard.data.trained_at}`}>
              accuracy {formatNumber(modelCard.data.metrics.accuracy * 100, 2)}%
            </span>
          ) : null}
        </div>
        <p className="hint">
          Predicts the orbit class from semi-major axis, eccentricity and inclination. Confidence is the forest's
          vote share, not a physical measurement.
        </p>
        <div className="field-grid">
          <label className="field">
            <span className="field__label">a (AU)</span>
            <input className="input" inputMode="decimal" value={inputs.a} onChange={update("a")} placeholder="1.69" />
          </label>
          <label className="field">
            <span className="field__label">e</span>
            <input className="input" inputMode="decimal" value={inputs.e} onChange={update("e")} placeholder="0.318" />
          </label>
          <label className="field">
            <span className="field__label">i (deg)</span>
            <input className="input" inputMode="decimal" value={inputs.i} onChange={update("i")} placeholder="23.0" />
          </label>
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={run}
            disabled={!validation.ok || status === "loading"}
          >
            {status === "loading" ? "Classifying…" : "Predict orbit class"}
          </button>
          {!validation.ok ? <span className="hint hint--inline">{validation.reason}</span> : null}
        </div>
      </section>

      {status === "loading" ? <LoadingBlock label="Running classifier" lines={2} /> : null}
      {status === "error" ? <ErrorBlock error={error} onRetry={run} title="Prediction failed" /> : null}
      {result ? <PredictionResult result={result} /> : null}
    </div>
  );
}

function PredictionResult({ result }) {
  const top = result.prediction;
  const probabilities = result.probabilities.slice(0, 6);
  const evidence = result.evidence;

  return (
    <>
      <section className="section">
        <h2 className="section__title">Prediction</h2>
        <div className="prediction">
          <span className="prediction__class" style={{ color: classColor(top.orbit_class) }}>
            {classLabel(top.orbit_class)}
          </span>
          <span className="prediction__confidence">
            confidence {(top.confidence * 100).toFixed(1)}%
          </span>
        </div>
        <div className="meter" role="img" aria-label={`Confidence ${(top.confidence * 100).toFixed(1)} percent`}>
          <span className="meter__fill" style={{ width: `${top.confidence * 100}%`, background: classColor(top.orbit_class) }} />
        </div>
        <p className="record__fullclass">{top.orbit_class}</p>

        {result.out_of_distribution.is_ood ? (
          <div className="callout callout--warn">
            <strong>Outside the training distribution.</strong>
            <ul>
              {result.out_of_distribution.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <h3 className="section__subtitle">Class probabilities</h3>
        <ul className="bars">
          {probabilities.map((row) => (
            <li key={row.orbit_class}>
              <span className="bars__label" title={row.orbit_class}>
                {classLabel(row.orbit_class)}
              </span>
              <span className="bars__track">
                <span
                  className="bars__fill"
                  style={{ width: `${Math.max(row.probability * 100, 0.6)}%`, background: classColor(row.orbit_class) }}
                />
              </span>
              <span className="bars__value">{(row.probability * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2 className="section__title">Supporting data</h2>
        {evidence && evidence.available ? (
          <>
            <p className="hint">
              Nearest {evidence.k} records in standardised (a, e, i) space, radius {evidence.radius}. This is the
              evidence the model's neighbourhood actually contains, not a calibrated probability.
            </p>
            <ul className="bars">
              {evidence.class_distribution.slice(0, 6).map((row) => (
                <li key={row.orbit_class}>
                  <span className="bars__label" title={row.orbit_class}>
                    {classLabel(row.orbit_class)}
                  </span>
                  <span className="bars__track">
                    <span
                      className="bars__fill"
                      style={{ width: `${Math.max(row.share * 100, 0.6)}%`, background: classColor(row.orbit_class) }}
                    />
                  </span>
                  <span className="bars__value">{row.count}</span>
                </li>
              ))}
            </ul>
            <h3 className="section__subtitle">Closest records</h3>
            <table className="neighbours">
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
                    <td>#{row.id}</td>
                    <td>{formatNumber(row.a, 3)}</td>
                    <td>{formatNumber(row.e, 3)}</td>
                    <td>{formatNumber(row.i, 1)}</td>
                    <td title={row.orbit_class}>{classLabel(row.orbit_class)}</td>
                    <td>{formatNumber(row.distance, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
      </section>
    </>
  );
}
