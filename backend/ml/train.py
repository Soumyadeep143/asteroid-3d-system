"""Train the orbit-class classifier and write the model plus its metadata.

Run from the repository root:

    python backend/ml/train.py

Outputs:
    model/model.pkl        joblib-compressed RandomForestClassifier
    model/model_meta.json  real training metrics, class list, feature ranges

Nothing here invents numbers: every value in model_meta.json is measured on a
held-out split of backend/train_dataset.csv.
"""

import hashlib
import json
import os
import platform
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import train_test_split

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
DATASET_PATH = os.path.join(REPO_ROOT, "backend", "train_dataset.csv")
MODEL_DIR = os.path.join(REPO_ROOT, "model")
MODEL_PATH = os.path.join(MODEL_DIR, "model.pkl")
META_PATH = os.path.join(MODEL_DIR, "model_meta.json")

FEATURES = ["a", "e", "i"]
TARGET = "Orbit_type"

# A compact forest: enough trees for stable probabilities, depth capped so the
# pickle stays small enough to ship in git and load inside a 512 MB instance.
N_ESTIMATORS = 120
MAX_DEPTH = 16
MIN_SAMPLES_LEAF = 5
SEED = 42


def sha256_of(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    if not os.path.exists(DATASET_PATH):
        raise SystemExit(f"Dataset not found at {DATASET_PATH}")

    df = pd.read_csv(DATASET_PATH)
    df = df.dropna(subset=FEATURES + [TARGET]).reset_index(drop=True)
    # Fit on plain arrays so predictions do not warn about missing feature names.
    X = df[FEATURES].astype(float).to_numpy()
    y = df[TARGET].astype(str).to_numpy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=SEED, stratify=y
    )

    model = RandomForestClassifier(
        n_estimators=N_ESTIMATORS,
        max_depth=MAX_DEPTH,
        min_samples_leaf=MIN_SAMPLES_LEAF,
        random_state=SEED,
        n_jobs=-1,
        class_weight=None,
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    accuracy = float(accuracy_score(y_test, y_pred))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro"))
    weighted_f1 = float(f1_score(y_test, y_pred, average="weighted"))
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)
    labels = list(model.classes_)
    cm = confusion_matrix(y_test, y_pred, labels=labels)

    per_class = []
    for name in labels:
        row = report.get(name, {})
        per_class.append(
            {
                "orbit_class": name,
                "precision": round(float(row.get("precision", 0.0)), 4),
                "recall": round(float(row.get("recall", 0.0)), 4),
                "f1": round(float(row.get("f1-score", 0.0)), 4),
                "support": int(row.get("support", 0)),
                "dataset_count": int((y == name).sum()),
            }
        )

    importances = [
        {"feature": f, "importance": round(float(w), 4)}
        for f, w in zip(FEATURES, model.feature_importances_)
    ]

    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump(model, MODEL_PATH, compress=3)

    meta = {
        "model_version": f"rf-{N_ESTIMATORS}x{MAX_DEPTH}-{datetime.now(timezone.utc):%Y%m%d}",
        "algorithm": "RandomForestClassifier",
        "hyperparameters": {
            "n_estimators": N_ESTIMATORS,
            "max_depth": MAX_DEPTH,
            "min_samples_leaf": MIN_SAMPLES_LEAF,
            "random_state": SEED,
        },
        "features": FEATURES,
        "target": TARGET,
        "classes": labels,
        "metrics": {
            "accuracy": round(accuracy, 4),
            "macro_f1": round(macro_f1, 4),
            "weighted_f1": round(weighted_f1, 4),
            "test_rows": int(len(y_test)),
            "train_rows": int(len(y_train)),
        },
        "per_class": per_class,
        "confusion_matrix": {"labels": labels, "matrix": cm.tolist()},
        "feature_importances": importances,
        "feature_ranges": {
            f: {
                "min": float(np.min(X[:, idx])),
                "max": float(np.max(X[:, idx])),
                "mean": float(np.mean(X[:, idx])),
                "std": float(np.std(X[:, idx])),
            }
            for idx, f in enumerate(FEATURES)
        },
        "dataset": {
            "path": "backend/train_dataset.csv",
            "rows": int(len(df)),
            "sha256": sha256_of(DATASET_PATH),
            "source": "JPL Small-Body Database export shipped with this repository",
            "has_designations": False,
            "note": "The export carries orbital elements only; there is no name or designation column.",
        },
        "environment": {
            "scikit_learn": sklearn.__version__,
            "numpy": np.__version__,
            "pandas": pd.__version__,
            "python": platform.python_version(),
        },
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "model_file_bytes": os.path.getsize(MODEL_PATH),
    }

    with open(META_PATH, "w", encoding="utf-8") as fh:
        json.dump(meta, fh, indent=2)

    print(f"rows={len(df)} train={len(y_train)} test={len(y_test)}")
    print(f"accuracy={accuracy:.4f} macro_f1={macro_f1:.4f} weighted_f1={weighted_f1:.4f}")
    print(f"model bytes={meta['model_file_bytes']:,}")
    print(f"wrote {MODEL_PATH}")
    print(f"wrote {META_PATH}")


if __name__ == "__main__":
    main()
