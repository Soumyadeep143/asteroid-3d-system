"""Small SQLite log of prediction requests.

The store is best-effort: if the filesystem is read-only the API keeps serving
and reports logging as unavailable instead of failing the prediction.
"""

import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

from app import config

_SCHEMA = """
CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    a REAL NOT NULL,
    e REAL NOT NULL,
    i REAL NOT NULL,
    predicted_class TEXT NOT NULL,
    confidence REAL,
    timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
)
"""


def _connect() -> sqlite3.Connection:
    path: Path = config.PREDICTION_DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, timeout=5)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> bool:
    try:
        with _connect() as conn:
            conn.execute(_SCHEMA)
        return True
    except Exception:  # pragma: no cover - depends on the host filesystem
        return False


def log_prediction(a: float, e: float, i: float, predicted_class: str, confidence: Optional[float]) -> bool:
    try:
        with _connect() as conn:
            conn.execute(
                "INSERT INTO predictions (a, e, i, predicted_class, confidence) VALUES (?, ?, ?, ?, ?)",
                (a, e, i, predicted_class, confidence),
            )
        return True
    except Exception:  # pragma: no cover
        return False


def get_history(limit: int = 20) -> List[Dict[str, Any]]:
    try:
        with _connect() as conn:
            rows = conn.execute(
                "SELECT id, a, e, i, predicted_class, confidence, timestamp "
                "FROM predictions ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [dict(row) for row in rows]
    except Exception:  # pragma: no cover
        return []
