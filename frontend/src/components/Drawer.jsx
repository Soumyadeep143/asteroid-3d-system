import React, { useEffect, useRef } from "react";

// Slide-over panel used for the inspector on tablets and the filter rail on
// phones. Closes on Escape, returns focus to the control that opened it, and
// keeps the page behind it inert to screen readers while it is open.
export default function Drawer({ open, title, onClose, children, side = "right", id = "drawer" }) {
  const panelRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    openerRef.current = document.activeElement;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const first = panelRef.current && panelRef.current.querySelector("button, [href], input, select, textarea");
    if (first) first.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (openerRef.current && typeof openerRef.current.focus === "function") openerRef.current.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={`drawer drawer--${side}`}>
      <button type="button" className="drawer__scrim" aria-label="Close panel" onClick={onClose} />
      <div className="drawer__panel" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} ref={panelRef}>
        <div className="drawer__head">
          <h2 className="drawer__title" id={`${id}-title`}>
            {title}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close panel">
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="drawer__body">{children}</div>
      </div>
    </div>
  );
}
