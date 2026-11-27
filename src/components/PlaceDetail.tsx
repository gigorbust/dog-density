"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatMeters } from "@/lib/geo";
import { placeSubtitle } from "@/lib/format";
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
  const dogN = place.hasSnapshot ? String(place.uniqueDogs) : "–";
  const kidN = place.hasSnapshot ? String(place.uniqueKids) : "–";

  let freshness: string;
  if (place.hasSnapshot) freshness = place.freshness;
  else if (place.signal === "park_cam") freshness = "No count yet";
  else freshness = "No live data yet";

  let noData: string | null = null;
  if (!place.hasSnapshot && place.signal !== "park_cam") {
    if (place.signal === "nearby_cam" && place.nearestCamM != null) {
      noData = `No live data. Street cam ${formatMeters(place.nearestCamM)} away — not a park view.`;
    } else if (place.nearestCamM != null) {
      noData = `No live data yet. Nearest public cam ${formatMeters(place.nearestCamM)} away.`;
    } else {
      noData = "No live data yet.";
    }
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

      <div className="hero-counts">
        <div className="count dogs">
          <div className={`n${place.hasSnapshot ? "" : " empty-n"}`}>{dogN}</div>
          <div className="k">{place.stale && place.hasSnapshot ? "Dogs, last check" : "Dogs, past hour"}</div>
        </div>
        <div className="count kids">
          <div className={`n${place.hasSnapshot ? "" : " empty-n"}`}>{kidN}</div>
          <div className="k">{place.stale && place.hasSnapshot ? "Kids, last check" : "Kids, past hour"}</div>
        </div>
      </div>
      <div className="meta">{freshness}</div>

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
