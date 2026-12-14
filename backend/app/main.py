"""Asteroid 3D System API.

FastAPI service over the shipped JPL orbital-element export plus the orbit-class
classifier. Every response is derived from the dataset or the trained model.
"""

import logging
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app import config
from app.db import sqlite
from app.routes import orbit, predict, sbdb
from app.services.dataset_service import dataset_service
from app.services.ml_service import ml_service

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("asteroid.api")

STARTED_AT = time.time()


@asynccontextmanager
async def lifespan(app: FastAPI):
    dataset_ok = dataset_service.load()
    model_ok = ml_service.load()
    app.state.prediction_log_ready = sqlite.init_db()
    logger.info(
        "startup complete dataset_ok=%s model_ok=%s rows=%s",
        dataset_ok,
        model_ok,
        dataset_service.row_count,
    )
    yield
    logger.info("shutdown")


app = FastAPI(
    title="Asteroid 3D System API",
    version="2.0.0",
    description=(
        "Read-only catalog over a JPL small-body orbital-element export, and a Random Forest "
        "orbit-class classifier that returns probabilities and neighbour evidence."
    ),
    lifespan=lifespan,
)

_origins = config.ALLOWED_ORIGINS or ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    # Credentials cannot be combined with a wildcard origin; this API uses none.
    allow_credentials="*" not in _origins,
    allow_origin_regex=config.ALLOWED_ORIGIN_REGEX or None,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1024)

app.include_router(orbit.router, prefix="/api")
app.include_router(predict.router, prefix="/api")
app.include_router(sbdb.router, prefix="/api")
app.include_router(orbit.legacy_router, prefix="/orbit")
app.include_router(predict.legacy_router)


@app.get("/")
async def root():
    return {
        "service": "Asteroid 3D System API",
        "version": app.version,
        "docs": "/docs",
        "endpoints": [
            "/health",
            "/api/dataset/summary",
            "/api/asteroids?limit=50&offset=0&orbit_class=Apollo&a_min=1&a_max=2.5",
            "/api/asteroids/{record_id}",
            "/api/predict (POST {a,e,i})",
            "/api/model",
            "/api/predictions/history?limit=20",
        ],
        "legacy": ["/orbit/list", "/orbit/asteroid/{index}", "/predict/?a=&e=&i=", "/predict/history"],
    }


@app.get("/health")
async def health():
    model_ok = ml_service.loaded
    dataset_ok = dataset_service.loaded
    return {
        "status": "ok" if (model_ok and dataset_ok) else "degraded",
        "model_loaded": model_ok,
        "dataset_loaded": dataset_ok,
        "dataset_rows": dataset_service.row_count,
        "dataset_loaded_at": dataset_service.loaded_at,
        "dataset_file_modified": dataset_service.file_modified,
        "model_version": ml_service.meta.get("model_version"),
        "prediction_log_ready": bool(getattr(app.state, "prediction_log_ready", False)),
        "uptime_seconds": round(time.time() - STARTED_AT, 3),
        "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "errors": [e for e in (ml_service.error, dataset_service.error) if e],
    }
