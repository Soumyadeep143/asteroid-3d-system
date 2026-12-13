import React from "react";
import { API_BASE, API_BASE_CONFIGURED } from "../api/client";
import Logo from "./Logo";

const VIEWS = [
  { key: "orrery", label: "Orrery" },
  { key: "catalog", label: "Catalogue" },
  { key: "classifier", label: "Classifier" },
  { key: "method", label: "Method" },
];

export default function TopNav({ view, onView, health, menuOpen, onMenu }) {
  const online = health.status === "success" && health.data && health.data.status === "ok";
  const degraded = health.status === "success" && health.data && health.data.status !== "ok";
  const offline = health.status === "error";
  const statusLabel = online ? "API online" : degraded ? "API degraded" : offline ? "API unreachable" : "Checking API";
  const statusClass = online ? "ok" : degraded ? "warn" : offline ? "danger" : "idle";

  return (
    <header className="nav">
      <div className="nav__inner">
        <a className="brand" href="#top" onClick={(event) => { event.preventDefault(); onView("orrery"); }}>
          <Logo />
          <span className="brand__text">
            <span className="brand__name">Asteroid Orbit Lab</span>
            <span className="brand__sub">Small-body orbital intelligence</span>
          </span>
        </a>

        <nav className="nav__links" aria-label="Sections">
          {VIEWS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`nav__link ${view === item.key ? "nav__link--active" : ""}`}
              onClick={() => onView(item.key)}
              aria-current={view === item.key ? "page" : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav__right">
          <span
            className={`status status--${statusClass}`}
            title={`API base: ${API_BASE}${API_BASE_CONFIGURED ? "" : " (build default; set REACT_APP_API_BASE_URL to change)"}`}
          >
            <span className="status__dot" aria-hidden="true" />
            <span className="status__label">{statusLabel}</span>
          </span>
          <button
            type="button"
            className="icon-btn nav__menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={onMenu}
          >
            <span className="sr-only">Menu</span>
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M3 6h14M3 10h14M3 14h14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
