"""Orbit-class classifier: probabilities, model metadata and neighbour evidence.

Everything returned to a client is measured: probabilities come from the
loaded forest, and the evidence block counts real dataset records near the
requested point in standardised (a, e, i) space.
"""

import json
import logging
from typing import Any, Dict, List, Optional

import joblib
import numpy as np

from app import config

logger = logging.getLogger(__name__)


class MLService:
    def __init__(self) -> None:
        self.model = None
        self.meta: Dict[str, Any] = {}
        self.loaded = False
        self.error: Optional[str] = None

    # ------------------------------------------------------------------ load
    def load(self) -> bool:
        try:
            self.model = joblib.load(config.MODEL_PATH)
            with open(config.MODEL_META_PATH, "r", encoding="utf-8") as fh:
                self.meta = json.load(fh)
            self.loaded = True
            self.error = None
            logger.info(
                "model loaded: %s (%s classes)", self.meta.get("model_version"), len(self.model.classes_)
            )
            return True
        except Exception as exc:
            self.model = None
            self.loaded = False
            self.error = f"model could not be loaded: {exc}"
            logger.exception("model load failed")
            return False

    # ------------------------------------------------------------------ meta
    def model_info(self) -> Dict[str, Any]:
        return {
            "loaded": self.loaded,
            "error": self.error,
            "model_version": self.meta.get("model_version"),
            "algorithm": self.meta.get("algorithm"),
            "hyperparameters": self.meta.get("hyperparameters", {}),
            "target": self.meta.get("target"),
            "features": self.meta.get("features"),
            "classes": self.meta.get("classes", []),
            "metrics": self.meta.get("metrics", {}),
            "per_class": self.meta.get("per_class", []),
            "feature_importances": self.meta.get("feature_importances", []),
            "feature_ranges": self.meta.get("feature_ranges", {}),
            "dataset": self.meta.get("dataset", {}),
            "environment": self.meta.get("environment", {}),
            "trained_at": self.meta.get("trained_at"),
            "model_file_bytes": self.meta.get("model_file_bytes"),
        }

    # ---------------------------------------------------------------- predict
    def _standardiser(self) -> Dict[str, Dict[str, float]]:
        ranges = self.meta.get("feature_ranges") or {}
        out: Dict[str, Dict[str, float]] = {}
        for feature in ("a", "e", "i"):
            stats = ranges.get(feature, {})
            mean = float(stats.get("mean", 0.0))
            std = float(stats.get("std", 0.0)) or 1.0
            out[feature] = {"mean": mean, "std": std}
        return out

    def _ood_messages(self, a: float, e: float, i: float) -> List[str]:
        ranges = self.meta.get("feature_ranges") or {}
        messages: List[str] = []
        units = {"a": "AU", "e": "", "i": "deg"}
        for feature, value in (("a", a), ("e", e), ("i", i)):
            stats = ranges.get(feature)
            if not stats:
                continue
            low, high = float(stats["min"]), float(stats["max"])
            if value < low or value > high:
                messages.append(
                    f"{feature}={value:g}{(' ' + units[feature]) if units[feature] else ''} is outside the "
                    f"training range {low:g} to {high:g}; the prediction is an extrapolation."
                )
            else:
                mean, std = float(stats["mean"]), float(stats["std"]) or 1.0
                if abs((value - mean) / std) > 4:
                    messages.append(
                        f"{feature}={value:g} is more than 4 standard deviations from the training mean "
                        f"({mean:.4g}); few training records look like this."
                    )
        return messages

    def predict(
        self,
        a: float,
        e: float,
        i: float,
        reference: Optional[np.ndarray] = None,
        reference_labels: Optional[np.ndarray] = None,
        reference_ids: Optional[np.ndarray] = None,
        k: Optional[int] = None,
    ) -> Dict[str, Any]:
        if not self.loaded or self.model is None:
            raise RuntimeError(self.error or "model is not loaded")

        features = np.array([[a, e, i]], dtype=np.float64)
        proba = self.model.predict_proba(features)[0]
        classes = [str(c) for c in self.model.classes_]
        ranked = sorted(
            ({"orbit_class": name, "probability": round(float(p), 6)} for name, p in zip(classes, proba)),
            key=lambda row: row["probability"],
            reverse=True,
        )
        top = ranked[0]

        evidence: Dict[str, Any] = {"available": False}
        if reference is not None and reference_labels is not None and len(reference) > 0:
            kk = int(min(k or config.NEIGHBOUR_K, len(reference)))
            stats = self._standardiser()
            scaled_ref = (reference - np.array([stats[f]["mean"] for f in ("a", "e", "i")], dtype=np.float32)) / np.array(
                [stats[f]["std"] for f in ("a", "e", "i")], dtype=np.float32
            )
            point = (features[0] - np.array([stats[f]["mean"] for f in ("a", "e", "i")])) / np.array(
                [stats[f]["std"] for f in ("a", "e", "i")]
            )
            distances = np.sqrt(((scaled_ref - point) ** 2).sum(axis=1))
            nearest_idx = np.argpartition(distances, kk - 1)[:kk]
            nearest_idx = nearest_idx[np.argsort(distances[nearest_idx])]
            neighbour_labels = reference_labels[nearest_idx]
            unique, counts = np.unique(neighbour_labels, return_counts=True)
            order = np.argsort(-counts)
            distribution = [
                {
                    "orbit_class": str(unique[idx]),
                    "count": int(counts[idx]),
                    "share": round(float(counts[idx]) / kk, 4),
                }
                for idx in order
            ]
            nearest = []
            for idx in nearest_idx[:5]:
                record_id = int(reference_ids[idx]) if reference_ids is not None else int(idx)
                row = reference[idx]
                nearest.append(
                    {
                        "id": record_id,
                        "a": round(float(row[0]), 6),
                        "e": round(float(row[1]), 6),
                        "i": round(float(row[2]), 6),
                        "orbit_class": str(reference_labels[idx]),
                        "distance": round(float(distances[idx]), 4),
                    }
                )
            evidence = {
                "available": True,
                "method": "standardised Euclidean distance in (a, e, i) over the shipped dataset",
                "k": kk,
                "radius": round(float(distances[nearest_idx[-1]]), 4),
                "class_distribution": distribution,
                "nearest": nearest,
            }

        ood_messages = self._ood_messages(a, e, i)

        return {
            "prediction": {"orbit_class": top["orbit_class"], "confidence": top["probability"]},
            "probabilities": ranked,
            "inputs": {"a": a, "e": e, "i": i},
            "evidence": evidence,
            "out_of_distribution": {
                "is_ood": bool(ood_messages),
                "messages": ood_messages,
            },
            "model": {
                "model_version": self.meta.get("model_version"),
                "algorithm": self.meta.get("algorithm"),
            "hyperparameters": self.meta.get("hyperparameters", {}),
            "target": self.meta.get("target"),
                "features": self.meta.get("features"),
                "trained_at": self.meta.get("trained_at"),
                "accuracy": (self.meta.get("metrics") or {}).get("accuracy"),
                "macro_f1": (self.meta.get("metrics") or {}).get("macro_f1"),
                "training_rows": (self.meta.get("metrics") or {}).get("train_rows"),
            },
        }


ml_service = MLService()
