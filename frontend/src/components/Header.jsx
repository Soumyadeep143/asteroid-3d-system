import React from "react";
import { API_BASE, API_BASE_CONFIGURED } from "../api/client";

export default function Header({ health, summary }) {
  const online = health.status === "success" && health.data && health.data.status === "ok";
  const degraded = health.status === "success" && health.data && health.data.status !== "ok";
  const offline = health.status === "error";

  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand__mark" aria-hidden="true" />
        <div>
          <h1 className="brand__title">Asteroid Orbit Lab</h1>
          <p className="brand__subtitle">JPL small-body elements · Random Forest orbit classifier</p>
        </div>
      </div>

      <dl className="header-stats">
        <div className="header-stat">
          <dt>Records</dt>
          <dd>{summary.data ? summary.data.rows.toLocaleString() : summary.status === "error" ? "—" : "…"}</dd>
        </div>
        <div className="header-stat">
          <dt>Classes</dt>
          <dd>{summary.data ? summary.data.classes.length : "—"}</dd>
        </div>
        <div className="header-stat">
          <dt>Model</dt>
          <dd>{health.data && health.data.model_version ? health.data.model_version : "—"}</dd>
        </div>
      </dl>

      <div className="header-status">
        <span
          className={`pill ${online ? "pill--ok" : degraded ? "pill--warn" : offline ? "pill--danger" : ""}`}
          title={`API base: ${API_BASE}${API_BASE_CONFIGURED ? "" : " (default; set REACT_APP_API_BASE_URL to change)"}`}
        >
          <span className={`dot ${online ? "dot--ok" : degraded ? "dot--warn" : offline ? "dot--danger" : "dot--idle"}`} />
          {online ? "API online" : degraded ? "API degraded" : offline ? "API unreachable" : "Checking API"}
        </span>
      </div>
    </header>
  );
}
