import React from "react";
import { formatCompact } from "../constants";
import { useCountUp } from "../hooks/useCountUp";

function Stat({ label, value, unit, digits = 0, hint, animate }) {
  const counted = useCountUp(typeof value === "number" ? value : null, { enabled: animate });
  const shown =
    typeof value === "number"
      ? digits > 0
        ? Number(counted).toFixed(digits)
        : formatCompact(Math.round(Number(counted)))
      : "—";
  return (
    <div className="hud-stat">
      <span className="hud-stat__label">{label}</span>
      <span className="hud-stat__value">
        {shown}
        {unit ? <span className="hud-stat__unit">{unit}</span> : null}
      </span>
      {hint ? <span className="hud-stat__hint">{hint}</span> : null}
    </div>
  );
}

// The overlay that tells a first-time visitor what they are looking at before
// they touch a control: dataset size, model quality and what is on screen.
export default function MissionHud({ summary, modelCard, sceneStats, reducedMotion, epochNote, compact = false }) {
  const rows = summary.data ? summary.data.rows : null;
  const classes = summary.data ? summary.data.classes.length : null;
  const accuracy = modelCard.data ? modelCard.data.metrics.accuracy * 100 : null;
  const neo = summary.data ? summary.data.flags.neo : null;

  return (
    <section className={`hud ${compact ? "hud--compact" : ""}`} aria-label="Dataset and model at a glance">
      <header className="hud__head">
        <span className="hud__eyebrow">
          <span className="hud__pulse" aria-hidden="true" />
          Live catalogue
        </span>
        <h1 className="hud__title">The inner Solar System, plotted from orbital elements</h1>
      </header>
      <div className="hud__stats">
        <Stat label="Records" value={rows} hint="rows" animate={!reducedMotion} />
        <Stat label="Orbit classes" value={classes} hint="labelled" animate={!reducedMotion} />
        <Stat label="Test accuracy" value={accuracy} digits={2} unit="%" hint="held-out" animate={!reducedMotion} />
        <Stat label="Near-Earth" value={neo} hint="flagged" animate={!reducedMotion} />
      </div>
      {!compact ? (
        <>
          <p className="hud__foot">
          {sceneStats
            ? `Scene: ${sceneStats.orbits} orbits · ${sceneStats.markers} markers from the current page.`
            : "Scene loading from the current catalogue page."}
          </p>
          {epochNote ? <p className="hud__epoch">{epochNote}</p> : null}
        </>
      ) : null}
    </section>
  );
}
