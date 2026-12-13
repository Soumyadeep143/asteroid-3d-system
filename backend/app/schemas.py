"""Request and response shapes for the public API."""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class PredictionInput(BaseModel):
    a: float = Field(..., gt=0, le=2000, description="Semi-major axis in AU", examples=[1.69])
    e: float = Field(..., ge=0, lt=1, description="Eccentricity", examples=[0.318])
    i: float = Field(..., ge=0, le=180, description="Inclination in degrees", examples=[22.99])


class Probability(BaseModel):
    orbit_class: str
    probability: float


class Prediction(BaseModel):
    orbit_class: str
    confidence: float


class Evidence(BaseModel):
    available: bool
    method: Optional[str] = None
    k: Optional[int] = None
    radius: Optional[float] = None
    class_distribution: Optional[List[Dict[str, Any]]] = None
    nearest: Optional[List[Dict[str, Any]]] = None


class OutOfDistribution(BaseModel):
    is_ood: bool
    messages: List[str] = Field(default_factory=list)


class PredictionResponse(BaseModel):
    prediction: Prediction
    probabilities: List[Probability]
    inputs: PredictionInput
    evidence: Evidence
    out_of_distribution: OutOfDistribution
    model: Dict[str, Any]
    logged: bool = False
    # Legacy alias kept for the original GET /predict/ contract.
    orbit_type: str


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    dataset_loaded: bool
    dataset_rows: int
    model_version: Optional[str] = None
    prediction_log_ready: bool
    uptime_seconds: float
    timestamp: str
