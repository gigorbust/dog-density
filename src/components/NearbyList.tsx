"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { sortByDisplay } from "@/lib/catalog";
import { computeDisplay, type Display } from "@/lib/display";
import { fetchReports, type PlaceReports } from "@/lib/reports";
import { fetchNearby, type NearbyResponse } from "@/lib/place-client";
import { DEFAULT_PROFILE_ID, PROFILE_STORAGE_KEY, PROFILES } from "@/lib/profiles";
import { PlaceCard } from "./PlaceCard";

const CITIES: Origin[] = [
  { cityId: "houston", label: "Houston", lat: 29.7604, lon: -95.3698, radiusKm: 40 },
  { cityId: "jupiter", label: "Jupiter, FL", lat: 26.9342, lon: -80.0942, radiusKm: 20 },
];

type Origin = {
  cityId: string;
  label: string;
  lat: number;
  lon: number;
  radiusKm: number;
};

const DEFAULT_ORIGIN: Origin = CITIES[0];

export function NearbyList() {
  const [profileId, setProfileId] = useState(DEFAULT_PROFILE_ID);
  const [origin, setOrigin] = useState<Origin>(DEFAULT_ORIGIN);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [data, setData] = useState<NearbyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<Record<string, PlaceReports>>({});

  useEffect(() => {
    try {
      const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (stored) setProfileId(stored);
    } catch {
      /* ignore */
    }
  }, []);

  const load = useCallback(async (next: Origin, nextProfile: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNearby({
        lat: next.lat,
        lon: next.lon,
        radiusKm: next.radiusKm,
        profileId: nextProfile,
        label: next.label,
        cityId: next.cityId,
      });
      setData(res);
      void fetchReports(res.places.map((p) => p.slug)).then(setReports);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load places");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(origin, profileId);
  }, [origin, profileId, load]);

  function setSort(id: string) {
    setProfileId(id);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, id);
    } catch {
      /* ignore */
    }
  }

  function useMyLocation() {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError("This browser won't share a location.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({
          cityId: "gps",
          label: "Your location",
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          radiusKm: 40,
        });
      },
      () => setGpsError("Location was denied. Houston is still the default."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }

  const useMiles = data?.origin.useMiles ?? true;
  const { places, displays } = useMemo(() => {
    const base = data?.places ?? [];
    const now = Date.now();
    const d: Record<string, Display> = {};
    for (const p of base) {
      d[p.slug] = computeDisplay({
        camAt: p.capturedAt,
        camDogs: p.uniqueDogs,
        camKids: p.uniqueKids,
        camHistory: p.camHistory,
        reports: reports[p.slug],
        now,
      });
    }
    return { places: sortByDisplay(base, d, profileId), displays: d };
  }, [data, reports, profileId]);

  return (
    <div>
      <div className="topbar">
        <div className="wordmark">Dog Density</div>
        <label className="sort">
          <span className="visually-hidden">Sort</span>
          <select
            value={profileId}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort places"
          >
            {PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="chip-row" role="tablist" aria-label="Location">
        {CITIES.map((c) => (
          <button
            key={c.cityId}
            type="button"
            className="chip"
            data-active={origin.cityId === c.cityId}
            onClick={() => setOrigin(c)}
          >
            {c.label}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          data-active={origin.cityId === "gps"}
          onClick={useMyLocation}
        >
          Near me
        </button>
      </div>
      {gpsError ? <p className="error notice">{gpsError}</p> : null}

      {error ? <p className="error">{error}</p> : null}
      {loading && !data ? <p className="status">Loading…</p> : null}
      {!loading && !places.length ? (
        <div className="empty">No dog parks nearby.</div>
      ) : null}
      <div className="list">
        {places.map((place) => (
          <PlaceCard key={place.slug} place={place} display={displays[place.slug]} useMiles={useMiles} profileId={profileId} />
        ))}
      </div>
    </div>
  );
}
