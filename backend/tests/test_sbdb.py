"""SBDB designation lookup tests.

No network: the JPL response shapes are stubbed so the matching rules, the
unresolved paths and the error path are tested deterministically.
"""

import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services import sbdb_service  # noqa: E402

FIELDS = sbdb_service.MATCH_FIELDS.split(",")

SINGLE = {
    "count": 1,
    "fields": FIELDS,
    "data": [["594913 'Aylo'chaxnim (2020 AV2)", "594913", "'Aylo'chaxnim", "IEO", "0.5553", "0.1773", "15.87", "0.457", "2461200.5", "2000594913"]],
}

MANY = {
    "count": 2,
    "fields": FIELDS,
    "data": [
        ["111 Thing (1901 AA)", "111", "Thing", "MBA", "2.7", "0.1", "5", "2.4", "2461200.5", "200000111"],
        ["222 Other (1901 BB)", "222", "Other", "MBA", "2.7", "0.1", "5", "2.4", "2461200.5", "200000222"],
    ],
}

NONE = {"count": 0, "fields": FIELDS, "data": []}

OBJECT = {
    "object": {
        "fullname": "433 Eros (A898 PA)",
        "shortname": "433 Eros",
        "des": "433",
        "spkid": "20000433",
        "neo": True,
        "pha": False,
        "orbit_class": {"name": "Amor", "code": "AMO"},
        "orbit_id": "659",
    },
    "orbit": {
        "epoch": "2461200.5",
        "data_arc": "4130",
        "last_obs": "2021-05-13",
        "elements": [
            {"name": "e", "value": "0.2229"},
            {"name": "a", "value": "1.458"},
            {"name": "q", "value": "1.133"},
            {"name": "i", "value": "10.83"},
        ],
    },
}

NOT_FOUND = {"message": "specified object was not found", "code": "200"}


@pytest.fixture(autouse=True)
def clear_cache():
    sbdb_service.cache.clear()
    yield
    sbdb_service.cache.clear()


def test_single_match_claims_the_name(monkeypatch):
    monkeypatch.setattr(sbdb_service, "_fetch", lambda url: SINGLE)
    result = sbdb_service.match_by_elements(0.5554425, 0.1769677, 15.86854)
    assert result["status"] == "matched"
    assert result["object"]["name"] == "'Aylo'chaxnim"
    assert result["object"]["orbit_class"] == "IEO"
    assert result["tolerance"] == pytest.approx(0.001)
    assert result["cached"] is False


def test_several_candidates_claim_nothing(monkeypatch):
    monkeypatch.setattr(sbdb_service, "_fetch", lambda url: MANY)
    result = sbdb_service.match_by_elements(2.7, 0.1, 5.0)
    assert result["status"] == "ambiguous"
    assert "object" not in result
    assert len(result["candidates"]) == 2


def test_no_candidate_stays_unresolved(monkeypatch):
    monkeypatch.setattr(sbdb_service, "_fetch", lambda url: NONE)
    result = sbdb_service.match_by_elements(3.3, 0.4, 22.0)
    assert result["status"] == "unresolved"
    assert "object" not in result


def test_tolerance_is_capped(monkeypatch):
    seen = {}

    def fake(url):
        seen["url"] = url
        return NONE

    monkeypatch.setattr(sbdb_service, "_fetch", fake)
    result = sbdb_service.match_by_elements(2.7, 0.1, 5.0, tolerance=5.0)
    assert result["tolerance"] == pytest.approx(0.02)
    assert "a%7CRG%7C2.680000%7C2.720000" in seen["url"]


def test_repeat_lookup_is_served_from_cache(monkeypatch):
    calls = {"n": 0}

    def fake(url):
        calls["n"] += 1
        return SINGLE

    monkeypatch.setattr(sbdb_service, "_fetch", fake)
    first = sbdb_service.match_by_elements(0.5554425, 0.1769677, 15.86854)
    second = sbdb_service.match_by_elements(0.5554425, 0.1769677, 15.86854)
    assert calls["n"] == 1
    assert first["cached"] is False
    assert second["cached"] is True


def test_search_returns_the_sbdb_object(monkeypatch):
    monkeypatch.setattr(sbdb_service, "_fetch", lambda url: OBJECT)
    result = sbdb_service.search("433")
    assert result["status"] == "found"
    assert result["object"]["full_name"] == "433 Eros (A898 PA)"
    assert result["object"]["sbdb_elements"]["a"] == "1.458"
    assert result["object"]["orbit_class_code"] == "AMO"


def test_search_of_unknown_designation_is_not_found(monkeypatch):
    monkeypatch.setattr(sbdb_service, "_fetch", lambda url: NOT_FOUND)
    result = sbdb_service.search("zzzznotanobject")
    assert result["status"] == "not_found"
    assert "object" not in result


def test_upstream_failure_is_reported_as_unavailable(monkeypatch):
    def boom(url):
        raise sbdb_service.SbdbUnavailable("JPL SBDB request failed: timed out")

    monkeypatch.setattr(sbdb_service, "_fetch", boom)
    with pytest.raises(sbdb_service.SbdbUnavailable):
        sbdb_service.match_by_elements(2.7, 0.1, 5.0)


def test_routes_surface_unavailable_as_503(client, monkeypatch):
    def boom(url):
        raise sbdb_service.SbdbUnavailable("JPL SBDB request failed: timed out")

    monkeypatch.setattr(sbdb_service, "_fetch", boom)
    response = client.get("/api/sbdb/match", params={"a": 2.7, "e": 0.1, "i": 5})
    assert response.status_code == 503
    assert "SBDB" in response.json()["detail"]


def test_route_rejects_out_of_range_tolerance(client):
    response = client.get("/api/sbdb/match", params={"a": 2.7, "e": 0.1, "i": 5, "tolerance": 0.5})
    assert response.status_code == 422
