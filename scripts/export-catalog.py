#!/usr/bin/env python3
"""Export a compact catalog from dogs.db for the Dog Density MVP app."""

from __future__ import annotations

import json
import math
import re
import sqlite3
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

DB = Path("/workspace/dogcount/data/dogs.db")
OUT = Path("/workspace/dogdensity-app/data/catalog.json")
MIN_SIGHTINGS = 2
NEAR_LIMIT_M = 2000.0
CELL_DEG = 0.03  # ~3.3 km

# Dedicated park livestreams (not a nearby street/harbor cam).
PARK_LIVE_CAM_SLUGS = {"cinquez_west", "cinquez_center", "cinquez_east"}

# Test cams counted in early runs; restored public page URLs + coords.
TEST_PLACES = [
    {
        "id": -1,
        "slug": "stives_harbour",
        "name": "St Ives Harbour",
        "kind": "public_cam",
        "city": "St Ives",
        "state": "Cornwall",
        "country": "GB",
        "lat": 50.2110,
        "lon": -5.4800,
        "test": True,
        "cam_slug": "stives_uk",
        "cam": {
            "slug": "stives_uk",
            "name": "St Ives Harbour, Cornwall, UK",
            "role": "public_live",
            "source": "youtube",
            "provider": "Aspects Holidays",
            "distanceM": 0,
            "url": "https://www.youtube.com/watch?v=T83mKGf_c3k",
            "embed": {"kind": "youtube", "id": "T83mKGf_c3k"},
        },
    },
    {
        "id": -2,
        "slug": "dublin_temple_bar",
        "name": "Temple Bar",
        "kind": "public_cam",
        "city": "Dublin",
        "state": None,
        "country": "IE",
        "lat": 53.3454,
        "lon": -6.2670,
        "test": True,
        "cam_slug": "dublin_ie",
        "cam": {
            "slug": "dublin_ie",
            "name": "EarthCam Dublin, Temple Bar",
            "role": "public_live",
            "source": "youtube",
            "provider": "EarthCam",
            "distanceM": 0,
            "url": "https://www.youtube.com/watch?v=3nyPER2kzqk",
            "embed": {"kind": "youtube", "id": "3nyPER2kzqk"},
        },
    },
]

OSM_NAME_RE = re.compile(
    r"^Dog parks? OSM (way|node|relation)/\d+$", re.IGNORECASE
)
YOUTUBE_RE = re.compile(
    r"(?:youtube\.com/(?:watch\?v=|live/|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})"
)


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def clean_name(name: str, city: str | None) -> str:
    n = (name or "").strip()
    if OSM_NAME_RE.match(n):
        n = "Dog park"
    if n.lower() == "dog park" and city:
        return f"Dog park, {city}"
    return n or "Dog park"


def youtube_id(url: str | None) -> str | None:
    if not url:
        return None
    m = YOUTUBE_RE.search(url)
    return m.group(1) if m else None


def cam_role(slug: str, distance_m: float | None, source: str | None) -> str:
    if slug in PARK_LIVE_CAM_SLUGS:
        return "park_live"
    if distance_m is not None and distance_m <= 300:
        return "nearby_public"
    return "distant"


def cell_key(lat: float, lon: float) -> tuple[int, int]:
    return (int(math.floor(lat / CELL_DEG)), int(math.floor(lon / CELL_DEG)))


def haversine_m(lat1, lon1, lat2, lon2) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * r * math.asin(math.sqrt(min(1.0, a)))


def confidence(window_seconds: int | None, frames: int, unique_total: int) -> tuple[str, str]:
    if not frames:
        return "none", "No frames were counted."
    if (window_seconds or 0) < 300 or frames < 8:
        return (
            "low",
            "Short test run. Counts are estimates, and a single pass can miss or double-count.",
        )
    if unique_total <= 0:
        return "medium", "No dogs or kids were confirmed in this window. Counts are estimates."
    return "medium", "Counts are estimates. We count bodies, not faces."


def main() -> None:
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row

    places = list(
        con.execute(
            """
            SELECT id, slug, name, kind, city, state, country, lat, lon, region
            FROM places
            WHERE lat IS NOT NULL AND lon IS NOT NULL
            """
        )
    )
    cams = list(
        con.execute(
            """
            SELECT id, slug, name, page_url, location, place_id, distance_m,
                   source, provider, lat, lon, status
            FROM cams
            """
        )
    )

    # Spatial index of geo-tagged cams for nearest-cam distance.
    cam_grid: dict[tuple[int, int], list[tuple[float, float]]] = defaultdict(list)
    for c in cams:
        if c["lat"] is None or c["lon"] is None:
            continue
        cam_grid[cell_key(c["lat"], c["lon"])].append((c["lat"], c["lon"]))

    def nearest_cam_m(lat: float, lon: float) -> float | None:
        i, j = cell_key(lat, lon)
        best = None
        # Search a 5x5 neighborhood of cells (~15 km) but stop early isn't needed;
        # we only care about <= NEAR_LIMIT_M.
        for di in range(-1, 2):
            for dj in range(-1, 2):
                for clat, clon in cam_grid.get((i + di, j + dj), ()):
                    d = haversine_m(lat, lon, clat, clon)
                    if d <= NEAR_LIMIT_M and (best is None or d < best):
                        best = d
        # If nothing in adjacent cells, try a wider ring once (for sparse areas).
        if best is None:
            for di in range(-2, 3):
                for dj in range(-2, 3):
                    if max(abs(di), abs(dj)) <= 1:
                        continue
                    for clat, clon in cam_grid.get((i + di, j + dj), ()):
                        d = haversine_m(lat, lon, clat, clon)
                        if d <= NEAR_LIMIT_M and (best is None or d < best):
                            best = d
        return None if best is None else round(best, 1)

    # Cams attached to a place (within 300 m in the DB, plus Cinquez).
    cams_by_place: dict[int, list[dict]] = defaultdict(list)
    for c in cams:
        if c["place_id"] is None:
            continue
        url = c["page_url"]
        yid = youtube_id(url)
        role = cam_role(c["slug"], c["distance_m"], c["source"])
        rec = {
            "slug": c["slug"],
            "name": c["name"],
            "role": role,
            "source": c["source"],
            "provider": c["provider"],
            "distanceM": None if c["distance_m"] is None else round(float(c["distance_m"]), 1),
            "url": url if (url and str(url).startswith("http")) else None,
            "embed": {"kind": "youtube", "id": yid} if yid else None,
        }
        cams_by_place[int(c["place_id"])].append(rec)

    # Also attach Juno Pier surf cam to Jupiter Dog Beach as nearby (386 m).
    juno = con.execute(
        "SELECT slug, name, page_url, source, provider, distance_m FROM cams WHERE slug='juno_pier_surf'"
    ).fetchone()
    jup_beach = con.execute(
        "SELECT id FROM places WHERE slug='jupiter_dog_beach_jupiter_fl_node9386836632'"
    ).fetchone()
    if juno and jup_beach:
        cams_by_place[int(jup_beach["id"])].append(
            {
                "slug": juno["slug"],
                "name": juno["name"],
                "role": "nearby_public",
                "source": juno["source"],
                "provider": juno["provider"],
                "distanceM": 386.4,
                "url": juno["page_url"],
                "embed": None,
            }
        )

    # Count snapshots from runs + raw tracks, keyed later by place slug.
    cam_id_to_slug = {int(c["id"]): c["slug"] for c in cams}
    snapshots_by_cam: dict[str, dict] = {}

    runs = list(con.execute("SELECT * FROM runs ORDER BY id"))
    # Hour-of-week history per cam for the app's "usually" estimate. Bucket is
    # "<UTC weekday 0=Sun>-<UTC hour>", matching the reports API. Sums + n; the
    # client divides. Only real counted runs go in; nothing is filled in.
    history_by_cam: dict[str, dict[str, dict]] = {}
    for run in runs:
        # Incomplete leftover runs (ended_at NULL) must not overwrite or
        # double-count a completed pass on the same cam and window.
        if not run["ended_at"]:
            continue
        cam_slug = cam_id_to_slug.get(int(run["cam_id"]))
        if not cam_slug:
            continue
        unique_dogs = int(
            con.execute(
                """
                SELECT COUNT(*) FROM dogs
                WHERE cam_id=? AND sightings_count>=? AND last_seen>=? AND last_seen<=?
                """,
                (run["cam_id"], MIN_SIGHTINGS, run["started_at"], run["ended_at"] or utc_now()),
            ).fetchone()[0]
        )
        # Kids are not gated on min_sightings (matches count_dogs.py).
        unique_kids = int(
            con.execute(
                """
                SELECT COUNT(*) FROM person_tracks
                WHERE cam_id=? AND age_group='child'
                  AND last_seen>=? AND last_seen<=?
                """,
                (run["cam_id"], run["started_at"], run["ended_at"] or utc_now()),
            ).fetchone()[0]
        )
        frames = list(
            con.execute(
                """
                SELECT captured_at, visible_now, kids_visible_now
                FROM frames WHERE run_id=? ORDER BY captured_at
                """,
                (run["id"],),
            )
        )
        last = frames[-1] if frames else None
        # Prefer the most recent frame that actually had a detection if the
        # last frame is empty but earlier frames in the short window were not.
        dogs_now = int(last["visible_now"]) if last else 0
        kids_now = int(last["kids_visible_now"] or 0) if last else 0
        captured_at = last["captured_at"] if last else run["ended_at"] or run["started_at"]
        conf, note = confidence(run["window_seconds"], len(frames), unique_dogs + unique_kids)
        started = datetime.fromisoformat(run["started_at"].replace("Z", "+00:00"))
        bucket = f"{(started.weekday() + 1) % 7}-{started.hour}"
        hb = history_by_cam.setdefault(cam_slug, {}).setdefault(bucket, {"dogs": 0, "kids": 0, "n": 0})
        hb["dogs"] += unique_dogs
        hb["kids"] += unique_kids
        hb["n"] += 1
        snapshots_by_cam[cam_slug] = {
            "uniqueDogs": unique_dogs,
            "uniqueKids": unique_kids,
            "dogsNow": dogs_now,
            "kidsNow": kids_now,
            "capturedAt": captured_at,
            "windowSeconds": run["window_seconds"],
            "frames": len(frames),
            "confidence": conf,
            "confidenceNote": note,
            "trend": [
                {
                    "t": f["captured_at"],
                    "dogs": int(f["visible_now"]),
                    "kids": int(f["kids_visible_now"] or 0),
                }
                for f in frames
            ],
        }

    out_places = []
    out_cams: dict[str, list] = {}
    out_snaps: dict[str, dict] = {}
    out_history: dict[str, dict] = {}

    for p in places:
        pid = int(p["id"])
        slug = p["slug"]
        lat, lon = float(p["lat"]), float(p["lon"])
        attached = cams_by_place.get(pid, [])
        park_cams = [c for c in attached if c["role"] == "park_live"]
        nearby_cams = [c for c in attached if c["role"] == "nearby_public"]
        if park_cams:
            signal = "park_cam"
            nearest = min((c["distanceM"] for c in park_cams if c["distanceM"] is not None), default=0)
        elif nearby_cams:
            signal = "nearby_cam"
            nearest = min((c["distanceM"] for c in nearby_cams if c["distanceM"] is not None), default=None)
        else:
            signal = "none"
            nearest = nearest_cam_m(lat, lon)

        rec = {
            "id": pid,
            "slug": slug,
            "name": clean_name(p["name"], p["city"]),
            "kind": p["kind"],
            "city": p["city"],
            "state": p["state"],
            "country": p["country"] or None,
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "signal": signal,
            "nearestCamM": nearest,
            "parkCamCount": len(park_cams),
        }
        out_places.append(rec)
        if attached:
            # Prefer park cams first, then nearer.
            attached.sort(key=lambda c: (0 if c["role"] == "park_live" else 1, c["distanceM"] or 9e9))
            out_cams[slug] = attached
            # A park's own live cams: do not add unique IDs across cameras
            # (the same dog can appear on more than one). Pick one snapshot
            # for the list — latest capture, then most dogs, then most kids —
            # and keep each cam's hour counts on the snapshot for the detail page.
            candidates = []
            for c in park_cams:
                snap = snapshots_by_cam.get(c["slug"])
                if snap:
                    candidates.append((c, snap))
            if candidates:
                def snap_key(item):
                    _c, s = item
                    return (s["capturedAt"], s["uniqueDogs"], s["uniqueKids"], s["frames"])
                best_c, best_s = max(candidates, key=snap_key)
                out_snaps[slug] = {
                    **best_s,
                    "sourceCam": best_c["slug"],
                    "sourceCamName": best_c["name"],
                    "camCounts": [
                        {
                            "slug": c["slug"],
                            "name": c["name"],
                            "uniqueDogs": s["uniqueDogs"],
                            "uniqueKids": s["uniqueKids"],
                            "dogsNow": s["dogsNow"],
                            "kidsNow": s["kidsNow"],
                        }
                        for c, s in candidates
                    ],
                }
                # History from the chosen cam only, so "usually" is not a sum.
                if best_c["slug"] in history_by_cam:
                    out_history[slug] = history_by_cam[best_c["slug"]]

    # Test / counted public cams, so ranking and share cards can be verified
    # with real snapshots (they are not dog parks).
    for tp in TEST_PLACES:
        rec = {
            "id": tp["id"],
            "slug": tp["slug"],
            "name": tp["name"],
            "kind": tp["kind"],
            "city": tp["city"],
            "state": tp["state"],
            "country": tp["country"],
            "lat": tp["lat"],
            "lon": tp["lon"],
            "signal": "public_cam",
            "nearestCamM": 0,
            "parkCamCount": 0,
            "test": True,
        }
        out_places.append(rec)
        out_cams[tp["slug"]] = [tp["cam"]]
        snap = snapshots_by_cam.get(tp["cam_slug"])
        if snap:
            out_snaps[tp["slug"]] = snap
        if tp["cam_slug"] in history_by_cam:
            out_history[tp["slug"]] = history_by_cam[tp["cam_slug"]]

    catalog = {
        "exportedAt": utc_now(),
        "attribution": "Place data © OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright",
        "defaults": {
            "cityId": "houston",
            "lat": 29.7604,
            "lon": -95.3698,
            "label": "Houston",
            "radiusKm": 40,
        },
        "cities": [
            {"id": "houston", "label": "Houston", "lat": 29.7604, "lon": -95.3698, "radiusKm": 40},
            {"id": "jupiter", "label": "Jupiter, FL", "lat": 26.9342, "lon": -80.0942, "radiusKm": 20},
        ],
        "placeCount": len(out_places),
        "places": out_places,
        "cams": out_cams,
        "snapshots": out_snaps,
        "history": out_history,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_mb = OUT.stat().st_size / 1e6
    n_park = sum(1 for p in out_places if p["signal"] == "park_cam")
    n_near = sum(1 for p in out_places if p["signal"] == "nearby_cam")
    n_named_generic = sum(1 for p in out_places if p["name"].startswith("Dog park"))
    print(
        f"wrote {OUT} ({size_mb:.2f} MB) places={len(out_places)} "
        f"park_cam={n_park} nearby_cam={n_near} with_cams={len(out_cams)} "
        f"snapshots={list(out_snaps)} genericish={n_named_generic}"
    )
    for slug, snap in out_snaps.items():
        print(f"  snapshot {slug}: {snap['uniqueDogs']} dogs / {snap['uniqueKids']} kids @ {snap['capturedAt']} conf={snap['confidence']}")


if __name__ == "__main__":
    main()
