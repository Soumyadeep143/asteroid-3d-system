import React from "react";

export function LoadingBlock({ label = "Loading", lines = 3 }) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <div className="state__spinner" aria-hidden="true" />
      <p className="state__label">{label}</p>
      <div className="skeleton" aria-hidden="true">
        {Array.from({ length: lines }).map((_, index) => (
          <span key={index} className="skeleton__line" style={{ width: `${88 - index * 14}%` }} />
        ))}
      </div>
    </div>
  );
}

export function ErrorBlock({ error, onRetry, title = "Request failed" }) {
  return (
    <div className="state state--error" role="alert">
      <p className="state__title">{title}</p>
      <p className="state__detail">{error && error.message ? error.message : String(error)}</p>
      {onRetry ? (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyBlock({ title, detail, action }) {
  return (
    <div className="state state--empty">
      <p className="state__title">{title}</p>
      {detail ? <p className="state__detail">{detail}</p> : null}
      {action}
    </div>
  );
}
