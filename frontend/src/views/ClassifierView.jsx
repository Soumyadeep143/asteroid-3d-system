import React from "react";
import { classColor, classLabel, formatNumber } from "../constants";
import ConfidenceGauge from "../components/ConfidenceGauge";
import OrbitSchematic from "../components/OrbitSchematic";
import PredictionForm from "../components/PredictionForm";
import PredictionReport from "../components/PredictionReport";
import { ErrorBlock, LoadingBlock } from "../components/States";
import { usePredict } from "../hooks/usePredict";

const PRESETS = [
  { label: "Amor example", a: "1.69", e: "0.318", i: "23.0" },
  { label: "Main-belt example", a: "2.77", e: "0.08", i: "5.4" },
  { label: "Jupiter Trojan example", a: "5.2", e: "0.06", i: "18.0" },
  { label: "Distant object example", a: "44.0", e: "0.2", i: "12.0" },
];

function Slider({ id, label, unit, min, max, step, value, onChange }) {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? Math.min(Math.max(numeric, min), max) : min;
  const percent = ((safe - min) / (max - min)) * 100;
  return (
    <div className="slider">
      <div className="slider__head">
        <label htmlFor={id} className="slider__label">
          {label} {unit ? <span className="field__unit">{unit}</span> : null}
        </label>
        <span className="slider__value">{Number.isFinite(numeric) ? value : "—"}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={safe}
        onChange={(event) => onChange(event.target.value)}
        style={{ "--fill": `${percent}%` }}
      />
    </div>
  );
}

export default function ClassifierView({ mode, seed, modelCard, selectedRecord, onSelectSeed, onInspect }) {
  const { inputs, setField, validation, status, error, result, run } = usePredict({ seed });

  const model = modelCard && modelCard.data ? modelCard.data : null;
  const metrics = model ? model.metrics : null;
  const importances = model ? model.feature_importances : null;
  const perClass = model ? model.per_class : null;

  return (
    <div className={`page page--classifier page--${mode}`}>
      <header className="page__head">
        <div>
          <span className="page__eyebrow">Classifier</span>
          <h1 className="page__title">Name the orbit class from three elements</h1>
          <p className="page__lede">
            A Random Forest trained on 63,271 rows predicts the orbit class from semi-major axis, eccentricity and
            inclination. It also returns the neighbouring training records the vote came from, so you can see why.
          </p>
        </div>
        {selectedRecord ? (
          <button type="button" className="btn btn--ghost" onClick={() => onSelectSeed(selectedRecord)}>
            Load record #{selectedRecord.id} elements
          </button>
        ) : null}
      </header>

      <div className="classifier-grid">
        <section className="card card--form" aria-labelledby="classifier-input-title">
          <h2 className="card__title" id="classifier-input-title">
            Orbital elements
          </h2>
          <PredictionForm
            inputs={inputs}
            setField={setField}
            validation={validation}
            status={status}
            onRun={run}
            idPrefix="cls"
          />

          <div className="slider-stack">
            <Slider id="cls-a-slider" label="Semi-major axis" unit="AU" min={0.4} max={8} step={0.01} value={inputs.a} onChange={(value) => setField("a", value)} />
            <Slider id="cls-e-slider" label="Eccentricity" min={0} max={0.99} step={0.005} value={inputs.e} onChange={(value) => setField("e", value)} />
            <Slider id="cls-i-slider" label="Inclination" unit="deg" min={0} max={180} step={0.5} value={inputs.i} onChange={(value) => setField("i", value)} />
          </div>

          <h3 className="subhead">Starting points</h3>
          <div className="presets">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="btn btn--tiny"
                onClick={() => {
                  setField("a", preset.a);
                  setField("e", preset.e);
                  setField("i", preset.i);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="hint">
            Presets are round numbers chosen to sit in four different regions of element space. They are not records
            from the catalogue; the result says so when a point falls outside the training range.
          </p>
        </section>

        <section className="card card--report" aria-labelledby="classifier-result-title">
          <h2 className="card__title" id="classifier-result-title">
            Result
          </h2>
          {status === "loading" ? <LoadingBlock label="Running the forest" lines={4} /> : null}
          {status === "error" ? <ErrorBlock error={error} onRetry={run} title="Prediction failed" /> : null}
          {status !== "success" ? (
            <div className="placeholder">
              <ConfidenceGauge value={0} orbitClass={null} />
              <p>
                Set three elements and run the classifier. The result shows the vote share, the full class
                distribution and the neighbouring training records behind it.
              </p>
            </div>
          ) : null}
          {result ? (
            <>
              <PredictionReport result={result} variant="full" />
              <div className="report__schematic">
                <h3 className="subhead">Query orbit</h3>
                <OrbitSchematic
                  record={{
                    id: "query",
                    a: Number(inputs.a),
                    e: Number(inputs.e),
                    i: Number(inputs.i),
                    orbit_class: result.prediction.orbit_class,
                  }}
                />
                <button type="button" className="btn btn--ghost" onClick={onInspect}>
                  Find this region in the catalogue
                </button>
              </div>
            </>
          ) : null}
        </section>
      </div>

      {model ? (
        <section className="card card--model" aria-labelledby="model-title">
          <div className="card__head">
            <h2 className="card__title" id="model-title">
              Model card
            </h2>
            <span className="card__meta">
              {model.model_version} · {model.algorithm} · trained {new Date(model.trained_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </span>
          </div>
          <div className="metric-row">
            <div className="metric">
              <span className="metric__label">Accuracy</span>
              <span className="metric__value">{(metrics.accuracy * 100).toFixed(2)}%</span>
              <span className="metric__hint">{metrics.test_rows.toLocaleString()} held-out rows</span>
            </div>
            <div className="metric">
              <span className="metric__label">Macro F1</span>
              <span className="metric__value">{metrics.macro_f1.toFixed(4)}</span>
              <span className="metric__hint">unweighted across 11 classes</span>
            </div>
            <div className="metric">
              <span className="metric__label">Weighted F1</span>
              <span className="metric__value">{metrics.weighted_f1.toFixed(4)}</span>
              <span className="metric__hint">class-frequency weighted</span>
            </div>
            <div className="metric">
              <span className="metric__label">Training rows</span>
              <span className="metric__value">{metrics.train_rows.toLocaleString()}</span>
              <span className="metric__hint">80/20 split, seed 42</span>
            </div>
          </div>

          <div className="model-grid">
            <div>
              <h3 className="subhead">Feature importance</h3>
              <ul className="bars">
                {importances.map((row) => (
                  <li key={row.feature}>
                    <span className="bars__label">{row.feature}</span>
                    <span className="bars__track">
                      <span className="bars__fill bars__fill--accent" style={{ width: `${row.importance * 100}%` }} />
                    </span>
                    <span className="bars__value">{(row.importance * 100).toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
              <p className="hint">
                Impurity-based importance from the fitted forest. Semi-major axis carries the most signal; inclination
                matters least of the three, which is why the confusion sits between neighbouring classes at similar a.
              </p>
            </div>
            <div>
              <h3 className="subhead">Per-class quality</h3>
              <div className="table-wrap">
                <table className="data-table data-table--compact">
                  <caption className="sr-only">Per-class precision, recall and F1 on the held-out split</caption>
                  <thead>
                    <tr>
                      <th scope="col">Class</th>
                      <th scope="col">Precision</th>
                      <th scope="col">Recall</th>
                      <th scope="col">F1</th>
                      <th scope="col">Support</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perClass.map((row) => (
                      <tr key={row.orbit_class}>
                        <th scope="row">
                          <span className="class-tag" style={{ "--tag": classColor(row.orbit_class) }}>
                            {classLabel(row.orbit_class)}
                          </span>
                        </th>
                        <td className="num">{formatNumber(row.precision * 100, 1)}%</td>
                        <td className="num">{formatNumber(row.recall * 100, 1)}%</td>
                        <td className="num">{formatNumber(row.f1 * 100, 1)}%</td>
                        <td className="num">{row.support.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
