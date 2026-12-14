"""Read-only catalog over the shipped JPL orbital-element export.

The dataset has no name or designation column, so a record is addressed by its
row index in the shipped file ("record id") plus its orbital elements.
"""

import hashlib
import json
import logging
import os
import re
from datetime import datetime, timezone
from typing import Any, Dict, Iterable, List, Optional

import numpy as np
import pandas as pd

from app import config

logger = logging.getLogger(__name__)

# CSV column -> API field name.
COLUMN_MAP = {
    "NEO_flag": "neo",
    "One_km_NEO_flag": "one_km_neo",
    "PHA_flag": "pha",
    "H": "H",
    "G": "G",
    "Num_obs": "num_obs",
    "rms": "rms",
    "U": "u",
    "Epoch": "epoch",
    "M": "mean_anomaly",
    "Peri": "arg_perihelion",
    "Node": "asc_node",
    "i": "i",
    "e": "e",
    "n": "mean_motion",
    "a": "a",
    "Num_opps": "num_opps",
    "Tp": "time_perihelion",
    "Orbital_period": "orbital_period",
    "Perihelion_dist": "perihelion_distance",
    "Aphelion_dist": "aphelion_distance",
    "Semilatus_rectum": "semilatus_rectum",
    "Synodic_period": "synodic_period",
    "Orbit_type": "orbit_class",
}

NUMERIC_FIELDS = [v for k, v in COLUMN_MAP.items() if v != "orbit_class"]
REQUIRED_FIELDS = ["a", "e", "i", "orbit_class"]
SORTABLE_FIELDS = {
    "id",
    "a",
    "e",
    "i",
    "H",
    "orbital_period",
    "perihelion_distance",
    "aphelion_distance",
    "num_obs",
    "mean_anomaly",
    "asc_node",
    "arg_perihelion",
}


class DatasetService:
    def __init__(self, path: Optional[str] = None) -> None:
        self.path = str(path or config.DATASET_PATH)
        self.df: Optional[pd.DataFrame] = None
        self.error: Optional[str] = None
        self._ref_matrix: Optional[np.ndarray] = None
        self.loaded_at: Optional[str] = None
        self.file_modified: Optional[str] = None
        self.file_sha256: Optional[str] = None
        self.file_bytes: Optional[int] = None

    # ------------------------------------------------------------------ load
    def load(self) -> bool:
        try:
            raw = pd.read_csv(self.path)
        except Exception as exc:  # pragma: no cover - filesystem dependent
            self.error = f"dataset could not be read: {exc}"
            logger.exception("dataset load failed")
            return False

        missing = [c for c in COLUMN_MAP if c not in raw.columns]
        if missing:
            self.error = f"dataset is missing columns: {', '.join(missing)}"
            return False

        df = raw.rename(columns=COLUMN_MAP)
        for field in NUMERIC_FIELDS:
            df[field] = pd.to_numeric(df[field], errors="coerce")
        df["orbit_class"] = df["orbit_class"].astype(str)

        # Record ids are the row positions in the shipped file, assigned before
        # any row is dropped, so they stay stable across reloads.
        df.insert(0, "id", np.arange(len(df), dtype=np.int64))
        df = df.dropna(subset=REQUIRED_FIELDS).reset_index(drop=True)

        self.df = df
        self.error = None
        self._ref_matrix = None
        self.loaded_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        try:
            stat = os.stat(self.path)
            self.file_modified = datetime.fromtimestamp(stat.st_mtime, timezone.utc).isoformat(timespec="seconds")
            self.file_bytes = int(stat.st_size)
            digest = hashlib.sha256()
            with open(self.path, "rb") as handle:
                for chunk in iter(lambda: handle.read(1024 * 1024), b""):
                    digest.update(chunk)
            self.file_sha256 = digest.hexdigest()
        except OSError as exc:  # pragma: no cover - filesystem dependent
            logger.warning("dataset provenance unavailable: %s", exc)
        logger.info("dataset loaded: %s rows from %s", len(df), self.path)
        return True

    @property
    def loaded(self) -> bool:
        return self.df is not None

    @property
    def row_count(self) -> int:
        return 0 if self.df is None else int(len(self.df))

    # ------------------------------------------------------------- reference
    def reference_matrix(self) -> np.ndarray:
        """Feature matrix (a, e, i) used for nearest-neighbour evidence."""
        if self._ref_matrix is None:
            if self.df is None:
                raise RuntimeError("dataset not loaded")
            self._ref_matrix = self.df[["a", "e", "i"]].to_numpy(dtype=np.float32)
        return self._ref_matrix

    def labels(self) -> np.ndarray:
        if self.df is None:
            raise RuntimeError("dataset not loaded")
        return self.df["orbit_class"].to_numpy()

    def ids(self) -> np.ndarray:
        if self.df is None:
            raise RuntimeError("dataset not loaded")
        return self.df["id"].to_numpy()

    # ---------------------------------------------------------------- summary
    def class_counts(self) -> List[Dict[str, Any]]:
        if self.df is None:
            return []
        counts = self.df["orbit_class"].value_counts()
        return [
            {"orbit_class": str(name), "count": int(count)}
            for name, count in counts.items()
        ]

    def summary(self) -> Dict[str, Any]:
        if self.df is None:
            return {"rows": 0, "classes": [], "ranges": {}, "flags": {}}
        ranges = {}
        for field in ("a", "e", "i", "H", "orbital_period"):
            series = self.df[field]
            ranges[field] = {
                "min": float(series.min()),
                "max": float(series.max()),
                "mean": float(series.mean()),
                "std": float(series.std()),
            }
        epochs = self.df["epoch"].dropna()
        epoch_counts = epochs.value_counts()
        epoch_summary = {
            "distinct": int(epoch_counts.size),
            "min_jd": float(epochs.min()) if epoch_counts.size else None,
            "max_jd": float(epochs.max()) if epoch_counts.size else None,
            "dominant": (
                {"jd": float(epoch_counts.index[0]), "rows": int(epoch_counts.iloc[0])}
                if epoch_counts.size
                else None
            ),
            "mixed": bool(epoch_counts.size > 1),
            "top": [
                {"jd": float(jd), "rows": int(rows)}
                for jd, rows in epoch_counts.head(12).items()
            ],
            "note": (
                "The export mixes element epochs: each record's orbit is the osculating ellipse at its own "
                "epoch, so two records on screen can be years apart. Every record carries its own epoch."
            ),
        }
        return {
            "rows": self.row_count,
            "epoch": epoch_summary,
            "provenance": {
                "path": self.path,
                "loaded_at": self.loaded_at,
                "file_modified": self.file_modified,
                "sha256": self.file_sha256,
                "bytes": self.file_bytes,
            },
            "classes": self.class_counts(),
            "ranges": ranges,
            "flags": {
                "neo": int((self.df["neo"] == 1.0).sum()),
                "pha": int((self.df["pha"] == 1.0).sum()),
                "one_km_neo": int((self.df["one_km_neo"] == 1.0).sum()),
            },
            "fields": ["id"] + [COLUMN_MAP[c] for c in COLUMN_MAP],
            "has_designations": False,
        }

    # ----------------------------------------------------------------- query
    def query(
        self,
        limit: int = 50,
        offset: int = 0,
        q: Optional[str] = None,
        orbit_class: Optional[Iterable[str]] = None,
        a_min: Optional[float] = None,
        a_max: Optional[float] = None,
        e_min: Optional[float] = None,
        e_max: Optional[float] = None,
        i_min: Optional[float] = None,
        i_max: Optional[float] = None,
        neo: Optional[bool] = None,
        pha: Optional[bool] = None,
        epoch: Optional[float] = None,
        sort: str = "id",
        order: str = "asc",
    ) -> Dict[str, Any]:
        if self.df is None:
            return {
                "total": 0,
                "limit": limit,
                "offset": offset,
                "items": [],
                "search_mode": None,
                "applied_filters": {},
            }

        df = self.df
        mask = np.ones(len(df), dtype=bool)
        applied: Dict[str, Any] = {}

        if epoch is not None:
            # Exact match: elements at a different epoch are a different solution,
            # so "near enough" would mix two incoherent snapshots.
            mask &= (df["epoch"] == float(epoch)).to_numpy()
            applied["epoch"] = float(epoch)

        classes = [c for c in (orbit_class or []) if c]
        if classes:
            mask &= df["orbit_class"].isin(classes).to_numpy()
            applied["orbit_class"] = classes

        for field, low, high in (
            ("a", a_min, a_max),
            ("e", e_min, e_max),
            ("i", i_min, i_max),
        ):
            if low is not None:
                mask &= (df[field] >= low).to_numpy()
            if high is not None:
                mask &= (df[field] <= high).to_numpy()
            if low is not None or high is not None:
                applied[field] = {"min": low, "max": high}

        if neo is not None:
            mask &= (df["neo"] == (1.0 if neo else 0.0)).to_numpy()
            applied["neo"] = neo
        if pha is not None:
            mask &= (df["pha"] == (1.0 if pha else 0.0)).to_numpy()
            applied["pha"] = pha

        search_mode = None
        if q:
            text = q.strip()
            if text:
                lowered = text.lower()
                if lowered.startswith("id:"):
                    text = text[3:].strip()
                    lowered = text.lower()
                if re.fullmatch(r"\d+", text):
                    search_mode = "record_id"
                    mask &= (df["id"] == int(text)).to_numpy()
                else:
                    search_mode = "orbit_class"
                    mask &= (
                        df["orbit_class"].str.contains(re.escape(lowered), case=False, regex=True)
                    ).to_numpy()
                applied["q"] = q

        sort_field = sort if sort in SORTABLE_FIELDS else "id"
        ascending = str(order).lower() != "desc"
        subset = df.loc[mask].sort_values(by=sort_field, ascending=ascending, kind="mergesort")

        total = int(len(subset))
        page = subset.iloc[offset : offset + limit]
        items = json.loads(page.to_json(orient="records")) if len(page) else []

        return {
            "total": total,
            "limit": limit,
            "offset": offset,
            "count": len(items),
            "items": items,
            "search_mode": search_mode,
            "applied_filters": applied,
            "sort": {"field": sort_field, "order": "asc" if ascending else "desc"},
        }

    def get(self, record_id: int) -> Optional[Dict[str, Any]]:
        if self.df is None:
            return None
        match = self.df.loc[self.df["id"] == record_id]
        if match.empty:
            return None
        return json.loads(match.iloc[[0]].to_json(orient="records"))[0]


dataset_service = DatasetService()
