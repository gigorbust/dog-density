import Link from "next/link";
import { formatDistance } from "@/lib/geo";
import { shortAge, type Display } from "@/lib/display";
import type { PlaceView } from "@/lib/types";

function cell(d: Display, key: "dogs" | "kids"): { text: string; cls: string } {
  if (d.mode === "none") return { text: "–", cls: " empty-n" };
  if (d.mode === "usually") return { text: `~${d[key]}`, cls: " usual-n" };
  return { text: String(d[key]), cls: "" };
}

export function PlaceCard({
  place,
  display,
  useMiles,
  profileId,
}: {
  place: PlaceView;
  display: Display;
  useMiles: boolean;
  profileId: string;
}) {
  const dogs = cell(display, "dogs");
  const kids = cell(display, "kids");
  const hasParkCam = place.signal === "park_cam";
  const mark = display.mode === "now" ? shortAge(display) : display.mode === "usually" ? "usually" : "";

  return (
    <Link href={`/p/${place.slug}?profile=${encodeURIComponent(profileId)}`} className="row" prefetch={false}>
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
      <div className={`row-num dogs${dogs.cls}`}>
        <span className="n">{dogs.text}</span>
        <span className="k">dogs</span>
      </div>
      <div className={`row-num kids${kids.cls}`}>
        <span className="n">{kids.text}</span>
        <span className="k">kids</span>
      </div>
      <div className={`fresh-mark${display.mode === "usually" ? " usual-mark" : ""}`}>{mark || "–"}</div>
    </Link>
  );
}
