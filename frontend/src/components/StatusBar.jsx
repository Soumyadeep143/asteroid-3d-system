import React from "react";
import { formatAge } from "../lib/provenance";
export default function StatusBar({ summary, health, sceneStats }) {
  const rows = summary.data ? summary.data.rows.toLocaleString() : "—";
  const rendered = sceneStats ? sceneStats.orbits : 0;
  const markers = sceneStats ? sceneStats.markers : 0;

  return (
    <footer className="statusbar">
      <div className="statusbar__group">
        <span className="statusbar__item">
          dataset <strong>{rows}</strong> records
        </span>
        <span className="statusbar__item statusbar__item--fresh">
          data {health.data && health.data.dataset_loaded_at ? formatAge(health.data.dataset_loaded_at) : "—"}
        </span>
        <span className="statusbar__item">
          scene <strong>{rendered}</strong> orbits · <strong>{markers}</strong> markers
        </span>
      </div>
      <div className="statusbar__group statusbar__group--right">
        <span className="statusbar__item">
          api {health.status === "error" ? "offline" : health.data ? "online" : "checking"}
        </span>
        <span className="statusbar__item">
          {health.data && health.data.dataset_rows
            ? `health ok · ${Math.round(health.data.uptime_seconds)}s up`
            : "health unknown"}
        </span>
      </div>
    </footer>
  );
}
