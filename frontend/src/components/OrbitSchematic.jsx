import React from "react";
import { classColor, formatNumber } from "../constants";
import { ellipsePoint, orbitShape, projectToBox } from "../scene/orbit";

const W = 320;
const H = 188;

// Scale drawing of one orbit from its own a and e, with the Sun at the focus.
// The ellipse is the conic section the elements describe, not a decoration.
export default function OrbitSchematic({ record, compact = false }) {
  const shape = record ? orbitShape(record.a, record.e) : null;
  const box = shape ? projectToBox(shape, W, H, 22) : null;
  if (!shape || !box) {
    return (
      <div className={`schematic schematic--empty ${compact ? "schematic--compact" : ""}`}>
        <p>Select an object to draw its orbit.</p>
      </div>
    );
  }

  const color = classColor(record.orbit_class);
  const rx = shape.a * box.scale;
  const ry = shape.b * box.scale;
  const sunX = box.cx + shape.c * box.scale;
  const sunY = box.cy;
  const perihelion = box.toSvg(ellipsePoint(shape, 0));
  const aphelion = box.toSvg(ellipsePoint(shape, Math.PI));
  const body = box.toSvg(ellipsePoint(shape, 0.9));
  // A small perihelion sits close to the Sun, so its label goes above the point
  // instead of beside it, where it would land in the Sun's glow.
  const perihelionCrowded = Math.abs(perihelion.x - sunX) < 60;

  return (
    <div className={`schematic ${compact ? "schematic--compact" : ""}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={
        `Orbit diagram for record ${record.id}: semi-major axis ${formatNumber(record.a, 3)} AU, ` +
        `eccentricity ${formatNumber(record.e, 3)}, perihelion ${formatNumber(shape.perihelion, 3)} AU, ` +
        `aphelion ${formatNumber(shape.aphelion, 3)} AU.`
      }>
        <defs>
          <radialGradient id={`sun-${record.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe6b0" />
            <stop offset="55%" stopColor="#ffb64d" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ff9d2e" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`orbit-${record.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.95" />
            <stop offset="100%" stopColor={color} stopOpacity="0.45" />
          </linearGradient>
        </defs>

        <line x1={aphelion.x} y1={aphelion.y} x2={perihelion.x} y2={perihelion.y} stroke="rgba(150,170,200,0.22)" strokeDasharray="3 4" />
        <ellipse cx={box.cx} cy={box.cy} rx={rx} ry={ry} fill="none" stroke={`url(#orbit-${record.id})`} strokeWidth="1.6" />
        <circle cx={sunX} cy={sunY} r="16" fill={`url(#sun-${record.id})`} />
        <circle cx={sunX} cy={sunY} r="2.6" fill="#ffd79a" />
        <circle cx={body.x} cy={body.y} r="3.4" fill={color} />
        <circle cx={body.x} cy={body.y} r="7" fill={color} opacity="0.18" />
        <circle cx={perihelion.x} cy={perihelion.y} r="2" fill="rgba(232,238,247,0.75)" />
        <circle cx={aphelion.x} cy={aphelion.y} r="2" fill="rgba(232,238,247,0.35)" />
        {/* The Sun sits at the focus, close to perihelion for a low-eccentricity
            orbit, and the body is drawn near perihelion. So q and Q are placed
            outside the ellipse on their own side, vertically centred on their
            point, and the Sun is labelled below itself. */}
        <text
          x={perihelionCrowded ? perihelion.x : perihelion.x + 10}
          y={perihelionCrowded ? Math.max(14, perihelion.y - 16) : perihelion.y + 4}
          className="schematic__label"
          textAnchor={perihelionCrowded ? "middle" : perihelion.x > W - 70 ? "end" : "start"}
        >
          q {formatNumber(shape.perihelion, 2)}
        </text>
        <text
          x={aphelion.x - 10}
          y={aphelion.y + 4}
          className="schematic__label"
          textAnchor={aphelion.x < 80 ? "start" : "end"}
        >
          Q {formatNumber(shape.aphelion, 2)}
        </text>
        <text x={sunX} y={Math.min(H - 6, sunY + 30)} className="schematic__label" textAnchor="middle">
          Sun
        </text>
      </svg>
      {!compact ? (
        <dl className="schematic__legend">
          <div>
            <dt>a</dt>
            <dd>{formatNumber(record.a, 3)} AU</dd>
          </div>
          <div>
            <dt>e</dt>
            <dd>{formatNumber(record.e, 3)}</dd>
          </div>
          <div>
            <dt>i</dt>
            <dd>{formatNumber(record.i, 2)}°</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}
