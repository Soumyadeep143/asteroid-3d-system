import React from "react";
import { formatNumber } from "../constants";
import { usePredict } from "../hooks/usePredict";
import { ErrorBlock, LoadingBlock } from "./States";
import PredictionForm from "./PredictionForm";
import PredictionReport from "./PredictionReport";

// Compact classifier for the orrery inspector rail. The full-page version lives
// in views/ClassifierView and shares the same hook, form and report.
export default function PredictionPanel({ seed, modelCard, onOpenClassifier }) {
  const predictState = usePredict({ seed });
  const { inputs, setField, validation, status, error, result, run } = predictState;

  return (
    <section className="section" aria-labelledby="classifier-title">
      <div className="section__head">
        <h2 className="section__title" id="classifier-title">
          Classifier
        </h2>
        {modelCard && modelCard.data ? (
          <span className="section__meta" title={`Trained ${modelCard.data.trained_at}`}>
            accuracy {formatNumber(modelCard.data.metrics.accuracy * 100, 2)}%
          </span>
        ) : null}
      </div>
      <p className="hint">
        Predicts the orbit class from a, e and i. Confidence is the forest's vote share, not a physical measurement.
      </p>
      <PredictionForm
        inputs={inputs}
        setField={setField}
        validation={validation}
        status={status}
        onRun={run}
        idPrefix="rail"
      />
      {status === "loading" ? <LoadingBlock label="Running classifier" lines={2} /> : null}
      {status === "error" ? <ErrorBlock error={error} onRetry={run} title="Prediction failed" /> : null}
      {result ? <PredictionReport result={result} variant="compact" /> : null}
      {onOpenClassifier ? (
        <button type="button" className="btn btn--ghost btn--block" onClick={onOpenClassifier}>
          Open the full classifier
        </button>
      ) : null}
    </section>
  );
}
