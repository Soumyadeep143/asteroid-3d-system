import React from "react";
import { classColor, formatNumber } from "../constants";
import { ellipsePoint, orbitShape, projectToBox } from "../scene/orbit";

const W = 320;
const H = 188;

// Label placement. The body marker's position is data and never moves; the
// label is what gives way. Each candidate is tested against the Sun's glow and
// the body marker, and the first clear one wins.
const LABEL_W = 56;

function labelBox(x, y, anchor) {
  if (anchor === "start") return [x, y - 12, x + LABEL_W, y + 4];
  if (anchor === "end") return [x - LABEL_W, y - 12, x, y + 4];
  return [x - LABEL_W / 2, y - 12, x + LABEL_W / 2, y + 4];
}

function clearOf(box, cx, cy, radius) {
  const nx = Math.max(box[0], Math.min(cx, box[2]));
  const ny = Math.max(box[1], Math.min(cy, box[3]));
  return Math.hypot(nx - cx, ny - cy) > radius;
}

function insideBox(box, width, height) {
  return box[0] >= 2 && box[2] <= width - 2 && box[1] >= 2 && box[3] <= height - 2;
}

function placeLabel(candidates, avoid, width, height) {
  let fallback = candidates[0];
  let bestGap = -Infinity;
  for (const candidate of candidates) {
    const box = labelBox(candidate.x, candidate.y, candidate.anchor);
    if (!insideBox(box, width, height)) continue;
    const clear = avoid.every(([cx, cy, radius]) => clearOf(box, cx, cy, radius));
    if (clear) return candidate;
    const gap = Math.min(
      ...avoid.map(([cx, cy]) => {
        const nx = Math.max(box[0], Math.min(cx, box[2]));
        const ny = Math.max(box[1], Math.min(cy, box[3]));
        return Math.hypot(nx - cx, ny - cy);
      })
    );
    if (gap > bestGap) {
      bestGap = gap;
      fallback = candidate;
    }
  }
  return fallback;
}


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
  // A small perihelion sits close to the Sun, so its label prefers the space
  // above the point; otherwise it prefers the space beside it.
  const perihelionCrowded = Math.abs(perihelion.x - sunX) < 60;
  const avoid = [
    [sunX, sunY, 20],
    [body.x, body.y, 11],
  ];
  const beside = { x: perihelion.x + 10, y: perihelion.y + 4, anchor: "start" };
  const above = { x: perihelion.x, y: Math.max(14, perihelion.y - 16), anchor: "middle" };
  const below = { x: perihelion.x, y: perihelion.y + 22, anchor: "middle" };
  const other = { x: perihelion.x - 10, y: perihelion.y + 4, anchor: "end" };
  // At extreme eccentricity the perihelion sits almost on the Sun and every
  // nearby slot is inside the glow, so the last candidates sit further out
  // along the same direction.
  const dirX = perihelion.x - sunX;
  const dirY = perihelion.y - sunY;
  const norm = Math.hypot(dirX, dirY) || 1;
  const farX = sunX + (dirX / norm) * 44;
  const farY = sunY + (dirY / norm) * 44;
  const far = [
    { x: farX, y: farY + 4, anchor: "middle" },
    { x: farX, y: farY - 18, anchor: "middle" },
    { x: farX, y: farY + 24, anchor: "middle" },
  ];
  const qLabel = placeLabel(
    (perihelionCrowded ? [above, below, beside, other] : [beside, above, below, other]).concat(far),
    avoid,
    W,
    H
  );
  const qLabelMax = placeLabel(
    [
      { x: aphelion.x - 10, y: aphelion.y + 4, anchor: "end" },
      { x: aphelion.x, y: aphelion.y - 16, anchor: "middle" },
      { x: aphelion.x + 10, y: aphelion.y + 4, anchor: "start" },
      { x: aphelion.x, y: aphelion.y + 22, anchor: "middle" },
    ],
    avoid,
    W,
    H
  );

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
        {/* The Sun sits at the focus, so its glow and the body marker crowd the
            perihelion side. The label gives way, never the marker. */}
        <text x={qLabel.x} y={qLabel.y} className="schematic__label" textAnchor={qLabel.anchor}>
          q {formatNumber(shape.perihelion, 2)}
        </text>
        <text x={qLabelMax.x} y={qLabelMax.y} className="schematic__label" textAnchor={qLabelMax.anchor}>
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
