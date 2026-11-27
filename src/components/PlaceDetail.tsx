"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { computeDisplay } from "@/lib/display";
import { fetchReports, reportsEnabled, type PlaceReports } from "@/lib/reports";
import { ReportControl } from "./ReportControl";
import { formatMeters } from "@/lib/geo";
import { noun, placeSubtitle } from "@/lib/format";
import { fetchPlace } from "@/lib/place-client";
import { DEFAULT_PROFILE_ID, PROFILE_STORAGE_KEY } from "@/lib/profiles";
import type { PlaceDetail as PlaceDetailType } from "@/lib/types";

export function PlaceDetail({
  slug,
  initial = null,
  initialProfileId,
}: {
  slug: string;
  initial?: PlaceDetailType | null;
  initialProfileId: string;
}) {
  const [profileId, setProfileId] = useState(initialProfileId || DEFAULT_PROFILE_ID);
  const [place, setPlace] = useState<PlaceDetailType | null>(initial);
  const [missing, setMissing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [reports, setReports] = useState<PlaceReports | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchReports([slug]).then((r) => {
      if (!cancelled) setReports(r[slug] ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (stored && stored !== profileId) setProfileId(stored);
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchPlace(slug, profileId).then((next) => {
      if (cancelled) return;
      if (next) {
        setPlace(next);
        setMissing(false);
      } else if (!initial) {
        setMissing(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [slug, profileId]);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/p/${place?.slug ?? slug}/`
      : `/p/${slug}/`;

  async function share() {
    if (!place) return;
    setShareError(null);
    const payload = { title: place.shareTitle, text: place.shareText, url: shareUrl };
    try {
      if (navigator.share) {
        await navigator.share(payload);
        return;
      }
      await navigator.clipboard.writeText(`${place.shareText} ${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(`${place.shareText} ${shareUrl}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        setShareError("Couldn't share from this browser. Copy the URL instead.");
      }
    }
  }

  if (missing) {
    return (
      <div>
        <div className="wordmark">Dog Density</div>
        <h1>That place isn’t in the directory.</h1>
        <Link href="/" className="btn" style={{ maxWidth: 280 }}>
          Back to nearby parks
        </Link>
      </div>
    );
  }
  if (!place) {
    return <p className="status">Loading…</p>;
  }

  const parkCams = place.cams.filter((c) => c.role === "park_live" || c.role === "public_live");
  const display = computeDisplay({
    camAt: place.capturedAt,
    camDogs: place.uniqueDogs,
    camKids: place.uniqueKids,
    camHistory: place.camHistory,
    reports,
  });
  const dogN = display.mode === "none" ? "–" : display.mode === "usually" ? `~${display.dogs}` : String(display.dogs);
  const kidN = display.mode === "none" ? "–" : display.mode === "usually" ? `~${display.kids}` : String(display.kids);
  const nCls = display.mode === "none" ? " empty-n" : display.mode === "usually" ? " usual-n" : "";
  const kLabel = display.mode === "now" ? "now" : display.mode === "usually" ? "usually" : "";

  let freshness: string;
  if (display.mode === "now") {
    const camLabel = place.sourceCamName
      ? (place.sourceCamName.split(",").pop() || place.sourceCamName).replace(/\s*Cam$/i, "").trim()
      : null;
    freshness = `${display.source === "cam" ? (camLabel ? `Counted by ${camLabel} cam` : "Counted by cam") : "Reported by a visitor"} · ${display.age}`;
  } else if (display.mode === "usually") {
    freshness = `Usually at this hour on this weekday · from ${display.samples} past ${display.samples === 1 ? "count" : "counts"}`;
  } else if (place.signal === "park_cam") freshness = "No count yet";
  else freshness = "No live data yet";

  let noData: string | null = null;
  if (display.mode === "none" && place.signal !== "park_cam") {
    if (place.signal === "nearby_cam" && place.nearestCamM != null) {
      noData = `No live data. Street cam ${formatMeters(place.nearestCamM)} away — not a park view.`;
    } else if (place.nearestCamM != null) {
      noData = `No live data yet. Nearest public cam ${formatMeters(place.nearestCamM)} away.`;
    } else {
      noData = "No live data yet.";
    }
  }

  function addOwnReport(r: { id: number; ts: number; dogs: number; kids: number }) {
    setReports((prev) => ({
      latest: { place_id: slug, dogs: r.dogs, kids: r.kids, ts: r.ts },
      usual: prev?.usual ?? {},
    }));
  }

  return (
    <div>
      <div className="topbar">
        <Link href="/" className="back">
          ← Nearby
        </Link>
        <button type="button" className="share-icon" onClick={() => void share()} aria-label="Share">
          {copied ? "Copied" : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
          )}
        </button>
      </div>

      <div className="detail-hero">
        {place.sourceBadge === "live cam" ? (
          <div className="badge live">{place.stale && place.hasSnapshot ? "Live cam · stale" : "Live cam"}</div>
        ) : place.sourceBadge === "nearby cam" ? (
          <div className="badge near">Nearby cam</div>
        ) : (
          <div className="badge">No live data</div>
        )}
        <h1 style={{ marginTop: 10 }}>{place.name}</h1>
        <div className="meta">{placeSubtitle(place)}</div>
      </div>

      <div className={`hero-counts mode-${display.mode}`}>
        <div className="count dogs">
          <div className={`n${nCls}`}>{dogN}</div>
          <div className="k">Dogs{kLabel ? `, ${kLabel}` : ""}</div>
        </div>
        <div className="count kids">
          <div className={`n${nCls}`}>{kidN}</div>
          <div className="k">Kids{kLabel ? `, ${kLabel}` : ""}</div>
        </div>
      </div>
      <div className="meta" data-testid="freshness">{freshness}</div>
      {place.camCounts && place.camCounts.length > 1 ? (
        <div className="meta" style={{ marginTop: 8 }}>
          {place.camCounts.map((c) => {
            const label = (c.name.split(",").pop() || c.name).replace(/\s*Cam$/i, "").trim();
            return (
              <div key={c.slug}>
                {label}: {noun(c.uniqueDogs, "dog", "dogs")}, {noun(c.uniqueKids, "kid", "kids")} in the past hour
              </div>
            );
          })}
        </div>
      ) : null}

      {reportsEnabled ? <ReportControl placeId={place.slug} onSent={addOwnReport} /> : null}

      {noData ? <div className="empty" style={{ marginTop: 16 }}>{noData}</div> : null}

      {shareError ? <p className="error notice">{shareError}</p> : null}

      {parkCams.length ? (
        <div className="cam-list" style={{ marginTop: 22 }}>
          {parkCams.map((cam) => (
            <div key={cam.slug}>
              {cam.embed?.kind === "youtube" ? (
                <div className="cam-frame">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${cam.embed.id}`}
                    title={cam.name}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
