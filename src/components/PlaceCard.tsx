import Link from "next/link";
import { formatDistance } from "@/lib/geo";
import type { PlaceView } from "@/lib/types";

function pair(now: number | null, hour: number | null, fresh: boolean, hasSnapshot: boolean): { text: string; empty: boolean } {
  if (!hasSnapshot) return { text: "–", empty: true };
  if (fresh) return { text: `${now ?? 0}/${hour ?? 0}`, empty: false };
  return { text: `–/${hour ?? 0}`, empty: false };
}

function freshMark(place: PlaceView): string {
  if (!place.hasSnapshot) return "–";
  const f = place.freshness;
  if (f === "just now") return "now";
  const min = f.match(/updated (\d+) min ago/);
  if (min) return `${min[1]}m`;
  const hr = f.match(/last check ([\d.]+)h ago/);
  if (hr) return `${hr[1]}h`;
  const day = f.match(/last check (\d+)d ago/);
  if (day) return `${day[1]}d`;
  return f;
}

export function PlaceCard({
  place,
  useMiles,
  profileId,
}: {
  place: PlaceView;
  useMiles: boolean;
  profileId: string;
}) {
  const fresh = place.hasSnapshot && !place.stale;
  const dogs = pair(place.dogsNow, place.uniqueDogs, fresh, place.hasSnapshot);
  const kids = pair(place.kidsNow, place.uniqueKids, fresh, place.hasSnapshot);
  const hasParkCam = place.signal === "park_cam";

  return (
    <Link href={`/p/${place.slug}?profile=${encodeURIComponent(profileId)}`} className="row">
      <div className="row-main">
        <div className="row-title">
          <h2 className="place-name">{place.name}</h2>
          {hasParkCam ? (
            <span className="cam-icon" title="Live park cam" aria-label="Live park cam">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
            </span>
          ) : null}
        </div>
        <div className="meta">
          {place.distanceKm != null ? formatDistance(place.distanceKm, useMiles) : ""}
        </div>
      </div>
      <div className={`row-num dogs${dogs.empty ? " empty-n" : ""}`}>
        <span className="n">{dogs.text}</span>
        <span className="k">dogs</span>
      </div>
      <div className={`row-num kids${kids.empty ? " empty-n" : ""}`}>
        <span className="n">{kids.text}</span>
        <span className="k">kids</span>
      </div>
      <div className="fresh-mark">{freshMark(place)}</div>
    </Link>
  );
}
