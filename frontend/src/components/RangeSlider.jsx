import React from "react";

export default function RangeSlider({ label, unit, min, max, step, value, onChange, hint }) {
  const [low, high] = value;
  const span = Math.max(max - min, step);
  const lowPercent = ((low - min) / span) * 100;
  const highPercent = ((high - min) / span) * 100;

  const clamp = (next) => {
    const [nextLow, nextHigh] = next;
    return [Math.min(nextLow, nextHigh), Math.max(nextLow, nextHigh)];
  };

  return (
    <div className="range">
      <div className="range__head">
        <span className="range__label">
          {label} {unit ? <span className="range__unit">{unit}</span> : null}
        </span>
        <span className="range__value">
          {formatEdge(low)} – {formatEdge(high)}
        </span>
      </div>
      <div className="range__track">
        <span className="range__rail" />
        <span
          className="range__fill"
          style={{ left: `${lowPercent}%`, right: `${100 - highPercent}%` }}
          aria-hidden="true"
        />
        <input
          type="range"
          aria-label={`${label} minimum`}
          min={min}
          max={max}
          step={step}
          value={low}
          onChange={(event) => onChange(clamp([Number(event.target.value), high]))}
        />
        <input
          type="range"
          aria-label={`${label} maximum`}
          min={min}
          max={max}
          step={step}
          value={high}
          onChange={(event) => onChange(clamp([low, Number(event.target.value)]))}
        />
      </div>
      {hint ? <p className="range__hint">{hint}</p> : null}
    </div>
  );
}

function formatEdge(value) {
  if (value === null || value === undefined) return "—";
  if (Math.abs(value) >= 100) return value.toFixed(0);
  if (Math.abs(value) >= 10) return value.toFixed(1);
  return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}
