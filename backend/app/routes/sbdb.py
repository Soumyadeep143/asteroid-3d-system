"""Designation lookup endpoints backed by JPL's Small-Body Database.

These exist because the bundled dataset has no names. They resolve one record
at a time and are explicit about it: a record that cannot be matched to exactly
one SBDB object comes back unresolved rather than borrowing a neighbour's name.
"""

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app import config
from app.services import sbdb_service

router = APIRouter(tags=["sbdb"])


@router.get("/sbdb/match")
def match(
    a: float = Query(..., gt=0, le=1000, description="Semi-major axis in au, from this dataset"),
    e: float = Query(..., ge=0, le=2, description="Eccentricity from this dataset"),
    i: float = Query(..., ge=0, le=180, description="Inclination in degrees from this dataset"),
    tolerance: Optional[float] = Query(
        None,
        gt=0,
        le=config.SBDB_MAX_TOLERANCE,
        description="Half-width of the match window in a, e and i. Defaults to the configured tolerance.",
    ),
):
    """Resolve one record to an SBDB object, or say why it could not be resolved."""
    try:
        return sbdb_service.match_by_elements(a, e, i, tolerance)
    except sbdb_service.SbdbUnavailable as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@router.get("/sbdb/search")
def search(q: str = Query(..., min_length=2, max_length=60, description="Designation or name, e.g. 433 or Eros")):
    """Look up a designation or name in the SBDB. This is JPL data, not dataset data."""
    try:
        return sbdb_service.search(q)
    except sbdb_service.SbdbUnavailable as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
