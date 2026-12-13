import React from "react";

const FIELDS = [
  { key: "a", label: "Semi-major axis", unit: "AU", placeholder: "1.69" },
  { key: "e", label: "Eccentricity", unit: "", placeholder: "0.318" },
  { key: "i", label: "Inclination", unit: "deg", placeholder: "23.0" },
];

export default function PredictionForm({ inputs, setField, validation, status, onRun, idPrefix = "pf" }) {
  return (
    <form
      className="predict-form"
      onSubmit={(event) => {
        event.preventDefault();
        onRun();
      }}
    >
      <div className="predict-form__grid">
        {FIELDS.map((field) => (
          <label className="field" key={field.key} htmlFor={`${idPrefix}-${field.key}`}>
            <span className="field__label">
              {field.label}
              {field.unit ? <span className="field__unit"> {field.unit}</span> : null}
            </span>
            <input
              id={`${idPrefix}-${field.key}`}
              className="input"
              inputMode="decimal"
              value={inputs[field.key]}
              placeholder={field.placeholder}
              onChange={(event) => setField(field.key, event.target.value)}
              aria-describedby={!validation.ok ? `${idPrefix}-error` : undefined}
            />
          </label>
        ))}
      </div>
      <div className="predict-form__actions">
        <button type="submit" className="btn btn--primary" disabled={!validation.ok || status === "loading"}>
          {status === "loading" ? "Classifying…" : "Predict orbit class"}
        </button>
        {!validation.ok ? (
          <span className="hint hint--inline" id={`${idPrefix}-error`}>
            {validation.reason}
          </span>
        ) : null}
      </div>
    </form>
  );
}
