"""Catalog endpoints: dataset summary, filtered listing, single records."""

from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query

from app import config
from app.services.dataset_service import dataset_service

router = APIRouter(tags=["catalog"])
legacy_router = APIRouter(tags=["catalog (legacy)"])


@router.get("/dataset/summary")
async def dataset_summary():
    """Row counts, class distribution, element ranges and provenance."""
    summary = dataset_service.summary()
    summary["provenance"] = {
        **summary.get("provenance", {}),
        "path": "backend/train_dataset.csv",
        "has_designations": False,
        "note": (
            "This export carries orbital elements only. There is no name or designation "
            "column, so records are addressed by their row index in the file."
        ),
    }
    return summary


@router.get("/asteroids")
async def list_asteroids(
    limit: int = Query(config.DEFAULT_PAGE_SIZE, ge=1, le=config.MAX_PAGE_SIZE),
    offset: int = Query(0, ge=0),
    q: Optional[str] = Query(
        None,
        description="Record id (for example 1234 or id:1234) or an orbit-class substring such as apollo.",
    ),
    orbit_class: Optional[List[str]] = Query(None, description="Repeat to filter by several classes."),
    a_min: Optional[float] = Query(None, ge=0),
    a_max: Optional[float] = Query(None, ge=0),
    e_min: Optional[float] = Query(None, ge=0, le=1),
    e_max: Optional[float] = Query(None, ge=0, le=1),
    i_min: Optional[float] = Query(None, ge=0, le=180),
    i_max: Optional[float] = Query(None, ge=0, le=180),
    neo: Optional[bool] = Query(None, description="Only near-Earth objects (or only non-NEOs)."),
    pha: Optional[bool] = Query(None, description="Only potentially hazardous asteroids (or only non-PHAs)."),
    epoch: Optional[float] = Query(
        None,
        description=(
            "Only records whose element epoch is exactly this Julian date. Elements at another epoch are a "
            "different solution, so this is an exact match rather than a range."
        ),
    ),
    sort: str = Query("id"),
    order: str = Query("asc", pattern="^(asc|desc)$"),
):
    """Filtered, paginated view of the shipped catalog."""
    if not dataset_service.loaded:
        raise HTTPException(status_code=503, detail=dataset_service.error or "dataset not loaded")
    return dataset_service.query(
        limit=limit,
        offset=offset,
        q=q,
        orbit_class=orbit_class,
        a_min=a_min,
        a_max=a_max,
        e_min=e_min,
        e_max=e_max,
        i_min=i_min,
        i_max=i_max,
        neo=neo,
        pha=pha,
        epoch=epoch,
        sort=sort,
        order=order,
    )


@router.get("/asteroids/{record_id}")
async def get_asteroid(record_id: int):
    """One catalog record by its row index in the shipped dataset."""
    if not dataset_service.loaded:
        raise HTTPException(status_code=503, detail=dataset_service.error or "dataset not loaded")
    record = dataset_service.get(record_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"no record with id {record_id}")
    return record


# --------------------------------------------------------------------- legacy
@legacy_router.get("/list")
async def legacy_list(limit: int = Query(10, ge=1, le=config.MAX_PAGE_SIZE)):
    """Original contract: the first N records as a plain array."""
    return dataset_service.query(limit=limit)["items"]


@legacy_router.get("/asteroid/{index}")
async def legacy_asteroid(index: int):
    record = dataset_service.get(index)
    if record is None:
        return {"error": "Index out of range"}
    return record
