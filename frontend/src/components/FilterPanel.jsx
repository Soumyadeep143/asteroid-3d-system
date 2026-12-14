import React from "react";
import RangeSlider from "./RangeSlider";
import { CLASS_COLORS, classColor, classLabel } from "../constants";
import { formatJulianDate } from "../lib/provenance";
import { LoadingBlock, ErrorBlock } from "./States";

export default function FilterPanel({ filters, onChange, onReset, summary, activeCount }) {
  const ranges = summary.data ? summary.data.ranges : null;
  // The eleven classes are a fixed set, so they render from first paint with
  // the counts filled in when the summary lands. Rendering the list only after
  // the fetch made the rail grow ~210 px after paint.
  const counts = new Map((summary.data ? summary.data.classes : []).map((item) => [item.orbit_class, item.count]));
  const classes = Object.keys(CLASS_COLORS).map((name) => ({
    orbit_class: name,
    count: counts.has(name) ? counts.get(name) : null,
  }));

  const toggleClass = (name) => {
    const next = filters.classes.includes(name)
      ? filters.classes.filter((item) => item !== name)
      : [...filters.classes, name];
    onChange({ ...filters, classes: next });
  };

  return (
    <div className="panel__body">
      <section className="section">
        <div className="section__head">
          <h2 className="section__title">Search</h2>
          {activeCount > 0 ? (
            <button type="button" className="btn btn--ghost" onClick={onReset}>
              Reset ({activeCount})
            </button>
          ) : null}
        </div>
        <input
          type="search"
          className="input"
          placeholder="Record id or class"
          value={filters.q}
          onChange={(event) => onChange({ ...filters, q: event.target.value })}
          aria-label="Search by record id or orbit class"
        />
        <p className="hint">
          The dataset ships without asteroid designations, so records are addressed by their row index in the file.
        </p>
      </section>

      <section className="section">
        <h2 className="section__title">Orbit class</h2>
        {/* The class chips render from first paint with their counts pending, so
            no loading block here: it would unmount and move the list. */}
        {summary.status === "error" ? <ErrorBlock error={summary.error} onRetry={summary.retry} /> : null}
        <div className="chips">
          {classes.map((item) => {
            const active = filters.classes.includes(item.orbit_class);
            return (
              <button
                key={item.orbit_class}
                type="button"
                className={`chip ${active ? "chip--active" : ""}`}
                onClick={() => toggleClass(item.orbit_class)}
                aria-pressed={active}
                title={item.orbit_class}
              >
                <span className="chip__dot" style={{ background: classColor(item.orbit_class) }} />
                <span className="chip__label">{classLabel(item.orbit_class)}</span>
                <span className="chip__count">{item.count === null ? "—" : item.count.toLocaleString()}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="section">
        <h2 className="section__title">Orbital elements</h2>
        {ranges ? (
          <>
            <RangeSlider
              label="Semi-major axis a"
              unit="AU"
              min={0.4}
              max={8}
              step={0.05}
              value={[filters.aMin, filters.aMax]}
              onChange={([aMin, aMax]) => onChange({ ...filters, aMin, aMax })}
              hint={`Dataset spans ${ranges.a.min.toFixed(2)}–${ranges.a.max.toFixed(0)} AU; the slider covers the inner system.`}
            />
            <RangeSlider
              label="Eccentricity e"
              min={0}
              max={1}
              step={0.01}
              value={[filters.eMin, filters.eMax]}
              onChange={([eMin, eMax]) => onChange({ ...filters, eMin, eMax })}
            />
            <RangeSlider
              label="Inclination i"
              unit="deg"
              min={0}
              max={180}
              step={1}
              value={[filters.iMin, filters.iMax]}
              onChange={([iMin, iMax]) => onChange({ ...filters, iMin, iMax })}
            />
          </>
        ) : (
          <LoadingBlock label="Loading ranges" lines={3} />
        )}
      </section>

      <section className="section">
        <h2 className="section__title">Element epoch</h2>
        <select
          className="input"
          value={filters.epoch === null || filters.epoch === undefined ? "" : String(filters.epoch)}
          onChange={(event) =>
            onChange({ ...filters, epoch: event.target.value === "" ? null : Number(event.target.value) })
          }
          aria-label="Filter by element epoch"
        >
          <option value="">Any epoch (mixed)</option>
          {(summary.data && summary.data.epoch && summary.data.epoch.top ? summary.data.epoch.top : []).map((item) => (
            <option key={item.jd} value={item.jd}>
              {formatJulianDate(item.jd)} · JD {item.jd} · {item.rows.toLocaleString()} rows
            </option>
          ))}
        </select>
        <p className="hint">
          Elements at different epochs are different solutions. Restricting to one epoch gives a scene whose orbits
          share a moment.
        </p>
      </section>

      <section className="section">
        <h2 className="section__title">Flags</h2>
        <label className="toggle">
          <input
            type="checkbox"
            checked={filters.neo}
            onChange={(event) => onChange({ ...filters, neo: event.target.checked })}
          />
          <span>Near-Earth object (NEO)</span>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={filters.pha}
            onChange={(event) => onChange({ ...filters, pha: event.target.checked })}
          />
          <span>Potentially hazardous (PHA)</span>
        </label>
        {summary.data ? (
          <p className="hint">
            {summary.data.flags.neo.toLocaleString()} NEO · {summary.data.flags.pha.toLocaleString()} PHA ·{" "}
            {summary.data.flags.one_km_neo.toLocaleString()} larger than 1 km
          </p>
        ) : null}
      </section>
    </div>
  );
}
