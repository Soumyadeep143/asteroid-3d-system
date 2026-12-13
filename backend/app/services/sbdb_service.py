"""On-demand designation lookup against JPL's Small-Body Database.

The dataset behind this app carries orbital elements only: no names, no
designations. Rather than inventing them or bulk-joining 79,089 rows to JPL,
this module resolves one record at a time, by orbital elements, inside a stated
tolerance, and only when exactly one SBDB object matches. Anything else stays
unresolved: a wrong asteroid name is worse than no name.

The SBDB API sends no CORS headers, so the browser cannot call it directly.
Every call goes through this service on the backend.
"""

from __future__ import annotations

import json
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

from app import config

USER_AGENT = "asteroid-orbit-lab/1.0 (+https://asteroid-orbit-lab.vercel.app)"

MATCH_FIELDS = "full_name,pdes,name,class,a,e,i,q,epoch,spkid"


class SbdbUnavailable(RuntimeError):
    """Raised when JPL's API cannot be reached or returns something unusable."""


class _Cache:
    def __init__(self, ttl: int, size: int) -> None:
        self._ttl = ttl
        self._size = size
        self._data: Dict[str, Tuple[float, Any]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> Optional[Any]:
        with self._lock:
            hit = self._data.get(key)
            if not hit:
                return None
            stamp, value = hit
            if time.time() - stamp > self._ttl:
                self._data.pop(key, None)
                return None
            return value

    def set(self, key: str, value: Any) -> None:
        with self._lock:
            if len(self._data) >= self._size:
                oldest = min(self._data, key=lambda k: self._data[k][0])
                self._data.pop(oldest, None)
            self._data[key] = (time.time(), value)

    def clear(self) -> None:
        with self._lock:
            self._data.clear()


cache = _Cache(config.SBDB_CACHE_TTL_SECONDS, config.SBDB_CACHE_SIZE)


def _fetch(url: str) -> Dict[str, Any]:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=config.SBDB_TIMEOUT_SECONDS) as response:
            payload = response.read().decode("utf-8", "replace")
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        raise SbdbUnavailable(f"JPL SBDB request failed: {error}") from error
    try:
        return json.loads(payload)
    except ValueError as error:
        raise SbdbUnavailable("JPL SBDB returned a body that is not JSON") from error


def _range(value: float, tolerance: float) -> str:
    return f"{value - tolerance:.6f}|{value + tolerance:.6f}"


def _delta(record: float, reported: Optional[str]) -> Optional[float]:
    try:
        return abs(record - float(reported))
    except (TypeError, ValueError):
        return None


def _summarise(row: List[Any], fields: List[str], elements: Dict[str, float]) -> Dict[str, Any]:
    item = dict(zip(fields, row))
    return {
        "full_name": item.get("full_name"),
        "pdes": item.get("pdes"),
        "name": item.get("name"),
        "orbit_class": item.get("class"),
        "spkid": item.get("spkid"),
        "sbdb_elements": {
            "a": item.get("a"),
            "e": item.get("e"),
            "i": item.get("i"),
            "q": item.get("q"),
            "epoch": item.get("epoch"),
        },
        "deltas": {
            "a": _delta(elements["a"], item.get("a")),
            "e": _delta(elements["e"], item.get("e")),
            "i": _delta(elements["i"], item.get("i")),
        },
    }


def match_by_elements(a: float, e: float, i: float, tolerance: Optional[float] = None) -> Dict[str, Any]:
    """Resolve one record to an SBDB object by orbital elements."""
    tol = config.SBDB_MATCH_TOLERANCE if tolerance is None else float(tolerance)
    tol = max(0.0, min(tol, config.SBDB_MAX_TOLERANCE))
    elements = {"a": float(a), "e": float(e), "i": float(i)}
    key = f"match|{a:.6f}|{e:.6f}|{i:.6f}|{tol:.6f}"
    cached = cache.get(key)
    if cached is not None:
        return {**cached, "cached": True}

    constraints = {
        "AND": [
            f"a|RG|{_range(elements['a'], tol)}",
            f"e|RG|{_range(elements['e'], tol)}",
            f"i|RG|{_range(elements['i'], tol)}",
        ]
    }
    query = urllib.parse.urlencode(
        {
            "fields": MATCH_FIELDS,
            "limit": 6,
            "sb-cdata": json.dumps(constraints, separators=(",", ":")),
        }
    )
    body = _fetch(f"{config.SBDB_QUERY_URL}?{query}")
    fields: List[str] = body.get("fields") or MATCH_FIELDS.split(",")
    rows: List[List[Any]] = body.get("data") or []
    count = int(body.get("count") or len(rows))

    if count == 0 or not rows:
        result: Dict[str, Any] = {
            "status": "unresolved",
            "reason": "no SBDB object has a, e and i inside the tolerance window",
            "tolerance": tol,
            "source": "NASA/JPL SBDB Query API",
        }
    elif count > 1:
        result = {
            "status": "ambiguous",
            "reason": f"{count} SBDB objects fall inside the tolerance window; no name is claimed",
            "tolerance": tol,
            "candidates": [_summarise(row, fields, elements) for row in rows[:5]],
            "source": "NASA/JPL SBDB Query API",
        }
    else:
        result = {
            "status": "matched",
            "tolerance": tol,
            "object": _summarise(rows[0], fields, elements),
            "source": "NASA/JPL SBDB Query API",
        }
    cache.set(key, result)
    return {**result, "cached": False}


def _element(orbit: Dict[str, Any], name: str) -> Optional[str]:
    for entry in orbit.get("elements") or []:
        if entry.get("name") == name:
            return entry.get("value")
    return None


def search(term: str) -> Dict[str, Any]:
    """Look up a designation or name directly in the SBDB."""
    text = (term or "").strip()
    if not text:
        return {"status": "invalid", "reason": "enter a designation or name", "source": "NASA/JPL SBDB API"}
    key = f"search|{text.lower()}"
    cached = cache.get(key)
    if cached is not None:
        return {**cached, "cached": True}

    body = _fetch(f"{config.SBDB_OBJECT_URL}?{urllib.parse.urlencode({'sstr': text})}")
    if not body.get("object"):
        result: Dict[str, Any] = {
            "status": "not_found",
            "reason": body.get("message") or "no SBDB object matches that designation",
            "source": "NASA/JPL SBDB API",
        }
        cache.set(key, result)
        return {**result, "cached": False}

    obj = body["object"]
    orbit = body.get("orbit") or {}
    orbit_class = obj.get("orbit_class") or {}
    result = {
        "status": "found",
        "object": {
            "full_name": obj.get("fullname"),
            "short_name": obj.get("shortname"),
            "pdes": obj.get("des"),
            "spkid": obj.get("spkid"),
            "orbit_class": orbit_class.get("name"),
            "orbit_class_code": orbit_class.get("code"),
            "neo": obj.get("neo"),
            "pha": obj.get("pha"),
            "sbdb_elements": {
                "a": _element(orbit, "a"),
                "e": _element(orbit, "e"),
                "i": _element(orbit, "i"),
                "q": _element(orbit, "q"),
                "epoch": orbit.get("epoch"),
            },
            "orbit_id": obj.get("orbit_id"),
            "data_arc": orbit.get("data_arc"),
            "last_obs": orbit.get("last_obs"),
        },
        "source": "NASA/JPL SBDB API",
    }
    cache.set(key, result)
    return {**result, "cached": False}
