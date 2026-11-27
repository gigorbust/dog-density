import { withBase } from "./base-path";
import { freshnessLabel, isStale, shareCopy } from "./format";
import { haversineKm, isInUsBox } from "./geo";
import { getProfile, type Profile } from "./profiles";
import { scoreCounts } from "./score";
import type { Display } from "./display";
import type {
  Cam,
  Place,
  PlaceDetail,
  PlaceView,
  Snapshot,
  SourceBadge,
} from "./types";

export type DataIndex = {
  exportedAt: string;
  attribution: string;
  tileDeg: number;
  defaults: { cityId: string; lat: number; lon: number; label: string; radiusKm: number };
  cities: { id: string; label: string; lat: number; lon: number; radiusKm: number }[];
  placeCount: number;
  tiles: string[];
};

type TileFile = {
  key: string;
  places: Place[];
  snapshots: Record<string, Snapshot>;
  history?: Record<string, PlaceView["camHistory"]>;
};

type DetailFile = {
  place: Place;
  cams: Cam[];
  snapshot?: Snapshot | null;
  history?: PlaceView["camHistory"];
};

const tileCache = new Map<string, Promise<TileFile>>();
const slugChunkCache = new Map<string, Promise<Record<string, string>>>();
let indexPromise: Promise<DataIndex> | null = null;

export function getIndex(): Promise<DataIndex> {
  if (!indexPromise) {
    indexPromise = fetch(withBase("/data/index.json")).then((res) => {
      if (!res.ok) throw new Error(`Failed to load place index (${res.status})`);
      return res.json();
    });
  }
  return indexPromise;
}

function tileKey(lat: number, lon: number, tileDeg: number): string {
  return `${Math.floor(lat / tileDeg)}_${Math.floor(lon / tileDeg)}`;
}

function tilesFor(lat: number, lon: number, radiusKm: number, tileDeg: number, known: Set<string>): string[] {
  const dlat = radiusKm / 111;
  const dlon = radiusKm / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const keys: string[] = [];
  const lat0 = Math.floor((lat - dlat) / tileDeg);
  const lat1 = Math.floor((lat + dlat) / tileDeg);
  const lon0 = Math.floor((lon - dlon) / tileDeg);
  const lon1 = Math.floor((lon + dlon) / tileDeg);
  for (let i = lat0; i <= lat1; i++) {
    for (let j = lon0; j <= lon1; j++) {
      const key = `${i}_${j}`;
      if (known.has(key)) keys.push(key);
    }
  }
  return keys;
}

function loadTile(key: string): Promise<TileFile> {
  let hit = tileCache.get(key);
  if (!hit) {
    hit = fetch(withBase(`/data/tiles/${key}.json`)).then((res) => {
      if (!res.ok) throw new Error(`Failed to load tile ${key} (${res.status})`);
      return res.json();
    });
    tileCache.set(key, hit);
  }
  return hit;
}

async function slugChunkId(slug: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(slug));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 2);
}

async function tileForSlug(slug: string): Promise<string | null> {
  const chunk = await slugChunkId(slug);
  let hit = slugChunkCache.get(chunk);
  if (!hit) {
    hit = fetch(withBase(`/data/slugs/${chunk}.json`)).then((res) => {
      if (!res.ok) return {};
      return res.json();
    });
    slugChunkCache.set(chunk, hit);
  }
  const map = await hit;
  return map[slug] ?? null;
}

function sourceBadge(place: Place): SourceBadge {
  if (place.signal === "park_cam" || place.signal === "public_cam") return "live cam";
  if (place.signal === "nearby_cam") return "nearby cam";
  return "no live data";
}

export function toView(
  place: Place,
  snapshot: Snapshot | undefined,
  profile: Profile,
  origin: { lat: number; lon: number } | null,
  now = Date.now(),
  camHistory: PlaceView["camHistory"] = {},
): PlaceView {
  const hasSnapshot = Boolean(snapshot);
  const stale = !snapshot || isStale(snapshot.capturedAt, now);
  const freshEnough = hasSnapshot && !stale;
  const score = freshEnough
    ? scoreCounts(snapshot!.uniqueDogs, snapshot!.uniqueKids, profile)
    : null;
  return {
    ...place,
    distanceKm: origin ? haversineKm(origin.lat, origin.lon, place.lat, place.lon) : null,
    uniqueDogs: snapshot ? snapshot.uniqueDogs : null,
    uniqueKids: snapshot ? snapshot.uniqueKids : null,
    dogsNow: snapshot ? snapshot.dogsNow : null,
    kidsNow: snapshot ? snapshot.kidsNow : null,
    capturedAt: snapshot ? snapshot.capturedAt : null,
    freshness: snapshot ? freshnessLabel(snapshot.capturedAt, now) : "no update yet",
    stale,
    hasSnapshot,
    confidence: snapshot?.confidence ?? "none",
    score,
    sourceBadge: sourceBadge(place),
    camHistory,
  };
}

/** Re-rank once live/usual displays are known: "now" first, then "usually", then the rest. */
export function sortByDisplay(views: PlaceView[], displays: Record<string, Display>, profileId: string): PlaceView[] {
  const profile = getProfile(profileId);
  const tier = (d: Display | undefined) => (d?.mode === "now" ? 0 : d?.mode === "usually" ? 1 : 2);
  const score = (d: Display | undefined) =>
    d && d.mode !== "none" ? scoreCounts(d.dogs, d.kids, profile) : 0;
  return [...views].sort((a, b) => {
    const da = displays[a.slug];
    const db = displays[b.slug];
    const t = tier(da) - tier(db);
    if (t !== 0) return t;
    const s = score(db) - score(da);
    if (s !== 0) return s;
    const sig = signalRank(a.signal) - signalRank(b.signal);
    if (sig !== 0) return sig;
    const ad = a.distanceKm ?? 1e9;
    const bd = b.distanceKm ?? 1e9;
    if (ad !== bd) return ad - bd;
    return a.name.localeCompare(b.name);
  });
}

function signalRank(signal: Place["signal"]): number {
  if (signal === "park_cam") return 0;
  if (signal === "public_cam") return 1;
  return 2;
}

export function sortPlaces(views: PlaceView[]): PlaceView[] {
  return [...views].sort((a, b) => {
    const as = a.score;
    const bs = b.score;
    const aScored = as !== null;
    const bScored = bs !== null;
    if (aScored && bScored && as !== bs) return (bs as number) - (as as number);
    if (aScored !== bScored) return aScored ? -1 : 1;
    const sig = signalRank(a.signal) - signalRank(b.signal);
    if (sig !== 0) return sig;
    const ad = a.distanceKm ?? 1e9;
    const bd = b.distanceKm ?? 1e9;
    if (ad !== bd) return ad - bd;
    return a.name.localeCompare(b.name);
  });
}

function toDetail(
  place: Place,
  snapshot: Snapshot | undefined,
  cams: Cam[],
  profileId: string,
  camHistory: PlaceView["camHistory"] = {},
): PlaceDetail {
  const profile = getProfile(profileId);
  const view = toView(place, snapshot, profile, null, Date.now(), camHistory);
  const share = shareCopy({
    name: place.name,
    uniqueDogs: view.uniqueDogs,
    uniqueKids: view.uniqueKids,
    dogsNow: view.dogsNow,
    kidsNow: view.kidsNow,
    stale: view.stale,
    hasSnapshot: view.hasSnapshot,
    signal: place.signal,
    freshness: view.freshness,
  });
  return {
    ...view,
    cams,
    confidenceNote: snapshot?.confidenceNote ?? null,
    trend: snapshot?.trend ?? [],
    camCounts: snapshot?.camCounts ?? [],
    sourceCamName: snapshot?.sourceCamName,
    shareText: share.text,
    shareTitle: share.title,
  };
}

export async function queryNearby(opts: {
  lat: number;
  lon: number;
  radiusKm: number;
  profileId: string;
  label?: string;
  cityId?: string;
}): Promise<{
  origin: {
    lat: number;
    lon: number;
    label: string;
    radiusKm: number;
    cityId: string | null;
    useMiles: boolean;
  };
  profileId: string;
  exportedAt: string;
  attribution: string;
  places: PlaceView[];
}> {
  const index = await getIndex();
  const known = new Set(index.tiles);
  const keys = tilesFor(opts.lat, opts.lon, opts.radiusKm, index.tileDeg, known);
  const tiles = await Promise.all(keys.map(loadTile));
  const profile = getProfile(opts.profileId);
  const origin = { lat: opts.lat, lon: opts.lon };
  const now = Date.now();
  const nearby: PlaceView[] = [];
  const seen = new Set<string>();

  for (const tile of tiles) {
    for (const place of tile.places) {
      if (seen.has(place.slug)) continue;
      seen.add(place.slug);
      if (place.kind === "public_cam") continue;
      const snap = tile.snapshots[place.slug];
      const view = toView(place, snap, profile, origin, now, tile.history?.[place.slug] ?? {});
      if ((view.distanceKm ?? 1e9) <= opts.radiusKm) nearby.push(view);
    }
  }

  const city = index.cities.find((c) => c.id === opts.cityId);
  return {
    origin: {
      lat: opts.lat,
      lon: opts.lon,
      label: opts.label || city?.label || index.defaults.label,
      radiusKm: opts.radiusKm,
      cityId: city?.id ?? opts.cityId ?? null,
      useMiles: isInUsBox(opts.lat, opts.lon),
    },
    profileId: opts.profileId,
    exportedAt: index.exportedAt,
    attribution: index.attribution,
    places: sortPlaces(nearby),
  };
}

export async function fetchPlaceDetail(slug: string, profileId: string): Promise<PlaceDetail | null> {
  const detailRes = await fetch(withBase(`/data/details/${encodeURIComponent(slug)}.json`));
  if (detailRes.ok) {
    const data = (await detailRes.json()) as DetailFile;
    return toDetail(data.place, data.snapshot ?? undefined, data.cams ?? [], profileId, data.history ?? {});
  }

  const key = await tileForSlug(slug);
  if (!key) return null;
  const tile = await loadTile(key);
  const place = tile.places.find((p) => p.slug === slug);
  if (!place) return null;
  return toDetail(place, tile.snapshots[slug], [], profileId, tile.history?.[slug] ?? {});
}

export function placeTileKey(lat: number, lon: number, tileDeg = 1): string {
  return tileKey(lat, lon, tileDeg);
}
