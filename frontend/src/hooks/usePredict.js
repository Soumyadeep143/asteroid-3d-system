import { useCallback, useEffect, useMemo, useState } from "react";
import { predict } from "../api/client";

const EMPTY_INPUT = { a: "", e: "", i: "" };

export function numberOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

// Shared classifier state so the compact panel in the orrery and the full
// classifier page run exactly the same request and validation.
export function usePredict({ seed, onResult } = {}) {
  const [inputs, setInputs] = useState(EMPTY_INPUT);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    if (!seed) return;
    setInputs({ a: String(seed.a), e: String(seed.e), i: String(seed.i) });
    setStatus("idle");
    setResult(null);
    setError(null);
  }, [seed]);

  const setField = useCallback((field, value) => {
    setInputs((current) => ({ ...current, [field]: value }));
  }, []);

  const validation = useMemo(() => {
    const a = numberOrNull(inputs.a);
    const e = numberOrNull(inputs.e);
    const i = numberOrNull(inputs.i);
    if (a === null || e === null || i === null) return { ok: false, reason: "Enter a, e and i." };
    if (a <= 0) return { ok: false, reason: "Semi-major axis must be positive." };
    if (e < 0 || e >= 1) return { ok: false, reason: "Eccentricity must be between 0 and 1." };
    if (i < 0 || i > 180) return { ok: false, reason: "Inclination must be between 0° and 180°." };
    return { ok: true, values: { a, e, i } };
  }, [inputs]);

  const run = useCallback(async () => {
    if (!validation.ok) return;
    setStatus("loading");
    setError(null);
    try {
      const data = await predict(validation.values);
      setResult(data);
      setStatus("success");
      if (onResult) onResult(data);
    } catch (requestError) {
      setError(requestError);
      setStatus("error");
    }
  }, [validation, onResult]);

  return { inputs, setField, setInputs, validation, status, error, result, run };
}
