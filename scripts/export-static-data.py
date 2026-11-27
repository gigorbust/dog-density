#!/usr/bin/env python3
"""Split catalog.json into geotiles + detail files for the static app."""

from __future__ import annotations

import hashlib
import json
import math
import shutil
from collections import defaultdict
from pathlib import Path

CATALOG = Path("/workspace/dogdensity-app/data/catalog.json")
OUT = Path("/workspace/dogdensity-app/public/data")
TILE_DEG = 1.0


def tile_key(lat: float, lon: float) -> str:
    return f"{math.floor(lat / TILE_DEG)}_{math.floor(lon / TILE_DEG)}"


def slug_prefix(slug: str) -> str:
    """Stable 256-way chunk so no one prefix (e.g. dog_park_*) is huge."""
    return hashlib.sha1(slug.encode("utf-8")).hexdigest()[:2]


def main() -> None:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    places = catalog["places"]
    cams = catalog.get("cams") or {}
    snapshots = catalog.get("snapshots") or {}
    history = catalog.get("history") or {}

    if OUT.exists():
        shutil.rmtree(OUT)
    tiles_dir = OUT / "tiles"
    details_dir = OUT / "details"
    slugs_dir = OUT / "slugs"
    tiles_dir.mkdir(parents=True)
    details_dir.mkdir(parents=True)
    slugs_dir.mkdir(parents=True)

    buckets: dict[str, list] = defaultdict(list)
    slug_tiles: dict[str, list[tuple[str, str]]] = defaultdict(list)

    for place in places:
        key = tile_key(place["lat"], place["lon"])
        buckets[key].append(place)
        slug_tiles[slug_prefix(place["slug"])].append((place["slug"], key))

    tile_keys = sorted(buckets)
    for key, group in buckets.items():
        slugs = {p["slug"] for p in group}
        (tiles_dir / f"{key}.json").write_text(
            json.dumps(
                {
                    "key": key,
                    "places": group,
                    "snapshots": {s: snapshots[s] for s in slugs if s in snapshots},
                    "history": {s: history[s] for s in slugs if s in history},
                },
                ensure_ascii=False,
                separators=(",", ":"),
            ),
            encoding="utf-8",
        )

    detail_slugs = sorted(set(cams) | set(snapshots))
    for slug in detail_slugs:
        place = next((p for p in places if p["slug"] == slug), None)
        if not place:
            continue
        (details_dir / f"{slug}.json").write_text(
            json.dumps(
                {
                    "place": place,
                    "cams": cams.get(slug) or [],
                    "snapshot": snapshots.get(slug),
                    "history": history.get(slug) or {},
                },
                ensure_ascii=False,
                separators=(",", ":"),
            ),
            encoding="utf-8",
        )

    for prefix, pairs in slug_tiles.items():
        (slugs_dir / f"{prefix}.json").write_text(
            json.dumps(dict(pairs), ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    static_slugs = sorted(
        {p["slug"] for p in places if p.get("signal") in {"park_cam", "public_cam"} or p["slug"] in snapshots}
    )
    (OUT / "static-slugs.json").write_text(
        json.dumps(static_slugs, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    index = {
        "exportedAt": catalog["exportedAt"],
        "attribution": catalog["attribution"],
        "tileDeg": TILE_DEG,
        "defaults": catalog["defaults"],
        "cities": catalog["cities"],
        "placeCount": catalog["placeCount"],
        "tiles": tile_keys,
    }
    (OUT / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    sizes = [(p.stat().st_size, p) for p in OUT.rglob("*.json")]
    total = sum(s for s, _ in sizes)
    biggest = max(sizes)
    print(
        f"wrote {OUT}: tiles={len(tile_keys)} details={len(list(details_dir.glob('*.json')))} "
        f"slug-chunks={len(list(slugs_dir.glob('*.json')))} static-slugs={len(static_slugs)} "
        f"total={total/1e6:.2f}MB biggest={biggest[1].name}:{biggest[0]/1e3:.1f}KB"
    )
    print("static slugs:", static_slugs)


if __name__ == "__main__":
    main()
