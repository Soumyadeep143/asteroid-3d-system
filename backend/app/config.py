"""Runtime configuration, all overridable through environment variables."""

import os
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
BACKEND_DIR = APP_DIR.parent
REPO_ROOT = BACKEND_DIR.parent


def _env(name: str, default: str) -> str:
    value = os.environ.get(name)
    return value if value not in (None, "") else default


def _env_path(name: str, default: Path) -> Path:
    return Path(_env(name, str(default))).expanduser().resolve()


DATASET_PATH = _env_path("DATASET_PATH", BACKEND_DIR / "train_dataset.csv")
MODEL_PATH = _env_path("MODEL_PATH", REPO_ROOT / "model" / "model.pkl")
MODEL_META_PATH = _env_path("MODEL_META_PATH", REPO_ROOT / "model" / "model_meta.json")
PREDICTION_DB_PATH = _env_path("PREDICTION_DB_PATH", BACKEND_DIR / "data" / "predictions.db")

# Comma-separated list. "*" allows any origin (no credentials are used then).
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in _env(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]

MAX_PAGE_SIZE = int(_env("MAX_PAGE_SIZE", "200"))
DEFAULT_PAGE_SIZE = int(_env("DEFAULT_PAGE_SIZE", "50"))
NEIGHBOUR_K = int(_env("NEIGHBOUR_K", "200"))
