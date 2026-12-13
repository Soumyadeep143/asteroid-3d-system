import React from "react";

// A brand mark drawn from the thing the product measures: a body on an orbit
// with the primary at the focus.
export default function Logo({ size = 30 }) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="Asteroid Orbit Lab"
      focusable="false"
    >
      <defs>
        <linearGradient id="logo-stroke" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7cf0dd" />
          <stop offset="1" stopColor="#5a9bff" />
        </linearGradient>
      </defs>
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="7.5"
        transform="rotate(-24 16 16)"
        fill="none"
        stroke="url(#logo-stroke)"
        strokeWidth="1.4"
        opacity="0.85"
      />
      <circle cx="16" cy="16" r="3.1" fill="#ffcf7a" />
      <circle cx="26.6" cy="9.4" r="2.1" fill="#7cf0dd" />
      <circle cx="5.6" cy="23" r="1.3" fill="#5a9bff" opacity="0.9" />
    </svg>
  );
}
