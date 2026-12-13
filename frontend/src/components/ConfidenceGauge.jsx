import React from "react";
import { classColor, classLabel } from "../constants";

const SIZE = 168;
const STROKE = 11;
const START = -220;
const SWEEP = 260;

function polar(cx, cy, radius, angleDeg) {
  const angle = (angleDeg * Math.PI) / 180;
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
}

function arcPath(fraction) {
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const radius = (SIZE - STROKE) / 2;
  const end = START + SWEEP * Math.min(Math.max(fraction, 0), 1);
  const from = polar(cx, cy, radius, START);
  const to = polar(cx, cy, radius, end);
  const largeArc = end - START > 180 ? 1 : 0;
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 ${largeArc} 1 ${to.x} ${to.y}`;
}

// Confidence is the forest's vote share for the winning class. It is drawn as a
// dial rather than a bar so it reads as a share of one vote, not a probability
// of being right.
export default function ConfidenceGauge({ value, orbitClass }) {
  const percent = Math.max(0, Math.min(1, value || 0));
  const color = classColor(orbitClass);
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const radius = (SIZE - STROKE) / 2;
  const start = polar(cx, cy, radius, START);
  const end = polar(cx, cy, radius, START + SWEEP);
  const track = `M ${start.x} ${start.y} A ${radius} ${radius} 0 1 1 ${end.x} ${end.y}`;

  return (
    <div className="gauge">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Confidence ${(percent * 100).toFixed(1)} percent for ${classLabel(orbitClass)}`}>
        <path d={track} fill="none" stroke="rgba(140,160,190,0.16)" strokeWidth={STROKE} strokeLinecap="round" />
        {percent > 0.001 ? (
          <path d={arcPath(percent)} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
        ) : null}
      </svg>
      <div className="gauge__readout">
        <span className="gauge__value" style={{ color }}>
          {(percent * 100).toFixed(1)}
          <span className="gauge__unit">%</span>
        </span>
        <span className="gauge__label">vote share</span>
      </div>
    </div>
  );
}
