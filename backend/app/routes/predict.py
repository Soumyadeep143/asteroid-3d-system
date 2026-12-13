"""Prediction endpoints: classify, model card, prediction history."""

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app import config
from app.db import sqlite
from app.schemas import PredictionInput, PredictionResponse
from app.services.dataset_service import dataset_service
from app.services.ml_service import ml_service

router = APIRouter(tags=["prediction"])
legacy_router = APIRouter(tags=["prediction (legacy)"])


def _run_prediction(payload: PredictionInput) -> dict:
    if not ml_service.loaded:
        raise HTTPException(status_code=503, detail=ml_service.error or "model not loaded")

    reference = labels = ids = None
    if dataset_service.loaded:
        reference = dataset_service.reference_matrix()
        labels = dataset_service.labels()
        ids = dataset_service.ids()

    try:
        result = ml_service.predict(
            payload.a,
            payload.e,
            payload.i,
            reference=reference,
            reference_labels=labels,
            reference_ids=ids,
        )
    except RuntimeError as exc:  # pragma: no cover - defensive
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    logged = sqlite.log_prediction(
        payload.a, payload.e, payload.i, result["prediction"]["orbit_class"], result["prediction"]["confidence"]
    )
    result["logged"] = logged
    result["orbit_type"] = result["prediction"]["orbit_class"]
    return result


@router.post("/predict", response_model=PredictionResponse)
async def predict(payload: PredictionInput):
    """Classify one set of orbital elements, with probabilities and evidence."""
    return _run_prediction(payload)


@router.get("/predict", response_model=PredictionResponse)
async def predict_get(
    a: float = Query(..., gt=0, le=2000),
    e: float = Query(..., ge=0, lt=1),
    i: float = Query(..., ge=0, le=180),
):
    """Query-string form of POST /api/predict, kept for simple integrations."""
    return _run_prediction(PredictionInput(a=a, e=e, i=i))


@router.get("/model")
async def model_card():
    """Model card: algorithm, measured metrics, importances, provenance."""
    info = ml_service.model_info()
    info["dataset_rows"] = dataset_service.row_count
    return info


@router.get("/predictions/history")
async def prediction_history(limit: int = Query(20, ge=1, le=100)):
    """Most recent predictions recorded by this instance."""
    return {"items": sqlite.get_history(limit), "limit": limit}


# --------------------------------------------------------------------- legacy
@legacy_router.get("/predict/", response_model=PredictionResponse)
async def legacy_predict(
    a: float = Query(..., gt=0, le=2000),
    e: float = Query(..., ge=0, lt=1),
    i: float = Query(..., ge=0, le=180),
):
    return _run_prediction(PredictionInput(a=a, e=e, i=i))


@legacy_router.get("/predict/history")
async def legacy_history(limit: int = Query(10, ge=1, le=100)):
    return sqlite.get_history(limit)
