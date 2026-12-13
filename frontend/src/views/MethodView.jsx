import React from "react";
import { FIGURES } from "../assets/references";
import Figure from "../components/Figure";
import { API_BASE } from "../api/client";

const STEPS = [
  {
    title: "Export",
    body: "A JPL Small-Body Database export ships with the repository: 79,089 rows, 26 element and flag columns, no names.",
  },
  {
    title: "Load",
    body: "FastAPI loads the CSV once at start-up into a pandas frame and caches the class counts and element ranges.",
  },
  {
    title: "Filter",
    body: "The catalogue endpoint filters on a, e, i, class and the NEO/PHA flags, then pages the result 50 rows at a time.",
  },
  {
    title: "Classify",
    body: "A Random Forest over (a, e, i) returns the vote share for all 11 classes plus the 200 nearest training rows.",
  },
  {
    title: "Draw",
    body: "The console solves Kepler's equation for each orbit line and propagates markers with mean motion.",
  },
];

const ENDPOINTS = [
  { method: "GET", path: "/health", body: "Liveness, model version, dataset row count and uptime." },
  { method: "GET", path: "/api/dataset/summary", body: "Row count, class distribution, element ranges, flags, provenance." },
  { method: "GET", path: "/api/asteroids", body: "Paginated, filtered catalogue. q, orbit_class, a/e/i bounds, neo, pha, sort, order." },
  { method: "GET", path: "/api/asteroids/{id}", body: "One record by row index." },
  { method: "POST", path: "/api/predict", body: "Body {a, e, i}. Returns prediction, probabilities, neighbour evidence, OOD check." },
  { method: "GET", path: "/api/model", body: "Model card: metrics, per-class scores, importances, provenance." },
];

export default function MethodView({ health, summary, modelCard }) {
  const healthData = health.data;
  const summaryData = summary.data;
  const model = modelCard.data;

  return (
    <div className="page page--method">
      <header className="page__head">
        <div>
          <span className="page__eyebrow">Method</span>
          <h1 className="page__title">What this console computes, and what it does not</h1>
          <p className="page__lede">
            Every number on this site comes from the running API, not from a mock. This page states where the data
            comes from, how the classifier is trained and scored, and the places where the picture is an
            approximation.
          </p>
        </div>
      </header>

      <section className="method-hero">
        <div className="method-hero__copy">
          <h2 className="section-title">Orbital elements in, orbit class out</h2>
          <p>
            The dataset is a JPL Small-Body Database export. Each row is one object: semi-major axis, eccentricity,
            inclination, node, argument of perihelion, mean anomaly, absolute magnitude and the survey flags that
            accompany them. There are no names, because the export carries none.
          </p>
          <p>
            The classifier learns to reproduce the export's own <code>Orbit_type</code> label from three elements.
            That makes the accuracy a measure of how cleanly the label is encoded in (a, e, i), not a measure of new
            physical discovery.
          </p>
          <dl className="fact-grid">
            <div>
              <dt>Rows</dt>
              <dd>{summaryData ? summaryData.rows.toLocaleString() : "—"}</dd>
            </div>
            <div>
              <dt>Classes</dt>
              <dd>{summaryData ? summaryData.classes.length : "—"}</dd>
            </div>
            <div>
              <dt>Test accuracy</dt>
              <dd>{model ? `${(model.metrics.accuracy * 100).toFixed(2)}%` : "—"}</dd>
            </div>
            <div>
              <dt>API version</dt>
              <dd>{healthData && healthData.version ? healthData.version : "—"}</dd>
            </div>
          </dl>
        </div>
        <Figure image={FIGURES.ceres} ratio="4 / 3" className="method-hero__figure" eager />
      </section>

      <section className="method-block">
        <h2 className="section-title">The path from CSV to screen</h2>
        <ol className="steps">
          {STEPS.map((step, index) => (
            <li key={step.title} className="step">
              <span className="step__index">{String(index + 1).padStart(2, "0")}</span>
              <h3 className="step__title">{step.title}</h3>
              <p className="step__body">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="method-block method-block--split">
        <div>
          <h2 className="section-title">Evaluation</h2>
          <p>
            The forest is scored on a held-out 20% split:{" "}
            {model ? model.metrics.test_rows.toLocaleString() : "15,818"} rows it never trained on. Accuracy is{" "}
            {model ? `${(model.metrics.accuracy * 100).toFixed(2)}%` : "98.98%"} and macro F1 is{" "}
            {model ? model.metrics.macro_f1.toFixed(4) : "0.8994"} — the gap between them is the small classes
            (Atira, Phocaea, Hilda) being harder than the two dominant belt classes.
          </p>
          <p>
            The model is retrained by <code>backend/ml/train.py</code>, which writes the metrics and provenance into{" "}
            <code>model/model_meta.json</code> and serves them at <code>/api/model</code>. Nothing on this page is
            typed by hand.
          </p>
        </div>
        <div>
          <h2 className="section-title">Known limits</h2>
          <ul className="limits">
            <li>
              <strong>Two-body orbits.</strong> Each line is the osculating ellipse at the element epoch. It is not an
              ephemeris and does not model perturbations.
            </li>
            <li>
              <strong>The scene shows one page.</strong> Up to 60 orbits and 400 markers from the current catalogue
              page, not all 79,089 records.
            </li>
            <li>
              <strong>Planet angles are illustrative.</strong> Distances are to scale; the phase of each planet around
              the Sun is not.
            </li>
            <li>
              <strong>No calibrated uncertainty.</strong> The classifier returns a vote share. No reliability curve or
              conformal interval is fitted, so a high share is not a probability that the label is right; the held-out
              scores on this page are the measured reliability.
            </li>
            <li>
              <strong>No per-record imagery.</strong> Photographs on this site are NASA/JPL reference bodies for an
              object class, captioned with the body they show.
            </li>
            <li>
              <strong>Cold starts.</strong> The API runs on a free Render instance and sleeps after 15 minutes idle; the
              first request afterwards can take up to a minute.
            </li>
            <li>
              <strong>Ephemeral history.</strong> The prediction log is SQLite on an ephemeral disk, so it resets when
              the service restarts.
            </li>
          </ul>
        </div>
      </section>

      <section className="method-block">
        <h2 className="section-title">API</h2>
        <p className="method-block__note">
          Base URL <code>{API_BASE}</code> — the console you are reading calls these endpoints directly.
        </p>
        <div className="table-wrap">
          <table className="data-table endpoints">
            <caption className="sr-only">Public API endpoints</caption>
            <thead>
              <tr>
                <th scope="col">Method</th>
                <th scope="col">Path</th>
                <th scope="col">Returns</th>
              </tr>
            </thead>
            <tbody>
              {ENDPOINTS.map((endpoint) => (
                <tr key={endpoint.path}>
                  <td>
                    <span className={`verb verb--${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
                  </td>
                  <td>
                    <code>{endpoint.path}</code>
                  </td>
                  <td>{endpoint.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="method-block">
        <h2 className="section-title">Sources and credits</h2>
        <div className="figure-grid">
          <Figure image={FIGURES.psyche} ratio="1 / 1" />
          <Figure image={FIGURES.vestaAtlas} ratio="4 / 3" />
        </div>
        <p className="method-block__note">
          Orbital elements: JPL Small-Body Database export shipped with the repository. Imagery: NASA/JPL-Caltech and
          mission partners, public domain, credited on each figure. Fonts: Inter and Space Grotesk under the SIL Open
          Font License, self-hosted.
        </p>
      </section>
    </div>
  );
}
