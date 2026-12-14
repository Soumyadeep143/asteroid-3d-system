"""API tests. Run from the backend directory: python -m pytest -q"""

import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_reports_loaded_state(client):
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert body["dataset_loaded"] is True
    assert body["dataset_rows"] > 70000


def test_dataset_summary_is_real(client):
    body = client.get("/api/dataset/summary").json()
    assert body["rows"] > 70000
    assert sum(row["count"] for row in body["classes"]) == body["rows"]
    assert body["has_designations"] is False
    assert body["ranges"]["a"]["min"] > 0


def test_listing_paginates_and_filters(client):
    first = client.get("/api/asteroids?limit=5&offset=0").json()
    assert first["total"] > 70000
    assert len(first["items"]) == 5
    assert first["items"][0]["id"] == 0

    apollos = client.get("/api/asteroids?orbit_class=Apollo&limit=5").json()
    assert apollos["total"] > 1000
    assert all(item["orbit_class"] == "Apollo" for item in apollos["items"])

    ranged = client.get("/api/asteroids?limit=10&a_min=1&a_max=1.5&e_max=0.3").json()
    assert all(1 <= item["a"] <= 1.5 and item["e"] <= 0.3 for item in ranged["items"])


def test_search_by_record_id_and_class(client):
    by_id = client.get("/api/asteroids?q=42").json()
    assert by_id["search_mode"] == "record_id"
    assert by_id["items"][0]["id"] == 42

    by_class = client.get("/api/asteroids?q=hungaria&limit=3").json()
    assert by_class["search_mode"] == "orbit_class"
    assert all("hungaria" in item["orbit_class"].lower() for item in by_class["items"])


def test_single_record_and_missing_record(client):
    record = client.get("/api/asteroids/7").json()
    assert record["id"] == 7
    assert client.get("/api/asteroids/99999999").status_code == 404


def test_prediction_returns_probabilities_and_evidence(client):
    response = client.post("/api/predict", json={"a": 1.6948, "e": 0.3182, "i": 22.9964})
    assert response.status_code == 200
    body = response.json()

    assert body["prediction"]["orbit_class"] == "Amor"
    assert 0.0 < body["prediction"]["confidence"] <= 1.0
    assert len(body["probabilities"]) == 11
    assert abs(sum(row["probability"] for row in body["probabilities"]) - 1.0) < 1e-4
    assert body["probabilities"][0]["orbit_class"] == body["prediction"]["orbit_class"]

    evidence = body["evidence"]
    assert evidence["available"] is True
    assert sum(row["count"] for row in evidence["class_distribution"]) == evidence["k"]
    assert len(evidence["nearest"]) == 5
    assert body["model"]["accuracy"] > 0.9
    assert body["out_of_distribution"]["is_ood"] is False


def test_prediction_flags_extrapolation(client):
    body = client.post("/api/predict", json={"a": 900, "e": 0.9, "i": 150}).json()
    assert body["out_of_distribution"]["is_ood"] is True
    assert body["out_of_distribution"]["messages"]


def test_prediction_rejects_invalid_elements(client):
    assert client.post("/api/predict", json={"a": -1, "e": 0.2, "i": 10}).status_code == 422
    assert client.post("/api/predict", json={"a": 2.5, "e": 1.4, "i": 10}).status_code == 422
    assert client.post("/api/predict", json={"a": 2.5, "e": 0.2, "i": 200}).status_code == 422


def test_legacy_endpoints_still_answer(client):
    listing = client.get("/orbit/list?limit=2").json()
    assert isinstance(listing, list) and len(listing) == 2

    legacy = client.get("/predict/?a=1.69&e=0.318&i=22.99").json()
    assert legacy["orbit_type"] == "Amor"

    history = client.get("/predict/history?limit=3").json()
    assert isinstance(history, list)


def test_model_card_reports_measured_metrics(client):
    body = client.get("/api/model").json()
    assert body["loaded"] is True
    assert body["metrics"]["accuracy"] > 0.9
    assert len(body["feature_importances"]) == 3
    assert body["dataset"]["has_designations"] is False


def test_summary_reports_epoch_and_provenance(client):
    body = client.get("/api/dataset/summary").json()
    epoch = body["epoch"]
    assert epoch["distinct"] > 1, "the export mixes element epochs"
    assert epoch["mixed"] is True
    assert epoch["dominant"]["rows"] > 0
    assert epoch["min_jd"] <= epoch["dominant"]["jd"] <= epoch["max_jd"]
    provenance = body["provenance"]
    assert len(provenance["sha256"]) == 64
    assert provenance["loaded_at"] and provenance["file_modified"]
    assert provenance["bytes"] > 0


def test_health_reports_when_the_dataset_was_loaded(client):
    body = client.get("/health").json()
    assert body["dataset_loaded_at"]
    assert body["dataset_file_modified"]


def test_model_card_exposes_the_training_configuration(client):
    body = client.get("/api/model").json()
    assert body["algorithm"]
    assert body["target"] == "Orbit_type"
    assert body["hyperparameters"]["n_estimators"] > 0
    assert body["hyperparameters"]["random_state"] is not None
    assert body["metrics"]["train_rows"] > 0
    assert len(body["dataset"]["sha256"]) == 64


def test_epoch_filter_is_an_exact_match(client):
    summary = client.get("/api/dataset/summary").json()
    dominant = summary["epoch"]["dominant"]["jd"]
    body = client.get("/api/asteroids", params={"limit": 5, "epoch": dominant}).json()
    assert body["total"] == summary["epoch"]["dominant"]["rows"]
    assert all(item["epoch"] == dominant for item in body["items"])
    # A different epoch is a different set of solutions, not a subset.
    other = client.get("/api/asteroids", params={"limit": 5, "epoch": summary["epoch"]["max_jd"]}).json()
    assert other["total"] < body["total"]
