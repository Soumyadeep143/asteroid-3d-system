import React from "react";
import { API_BASE } from "../api/client";

export default function StatusBar({ summary, health, sceneStats }) {
  const rows = summary.data ? summary.data.rows.toLocaleString() : "—";
  const rendered = sceneStats ? sceneStats.orbits : 0;
  const markers = sceneStats ? sceneStats.markers : 0;

  return (
    <footer className="status-bar">
      <span className="status-bar__item">dataset {rows} records · no designations in source</span>
      <span className="status-bar__item">
        scene {rendered} orbits · {markers} markers
      </span>
      <span className="status-bar__item">api {API_BASE.replace(/^https?:\/\//, "")}</span>
      <span className="status-bar__item status-bar__item--right">
        {health.data && health.data.dataset_rows
          ? `health ok · ${health.data.uptime_seconds}s up`
          : "health unknown"}
      </span>
    </footer>
  );
}
