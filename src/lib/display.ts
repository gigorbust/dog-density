import { freshnessLabel } from "./format";
import type { HourBucket, PlaceReports } from "./reports";

/**
 * What a place shows for dogs/kids. Order, never inventing numbers:
 *  1. "now": a cam count or a report from the last 60 min (cam wins when both exist), with its age.
 *  2. "usually": the average for this weekday + hour from real history (cam runs + older reports).
 *  3. "none": a dash.
 */
export type Display =
  | { mode: "now"; dogs: number; kids: number; source: "cam" | "report"; at: string; age: string }
  | { mode: "usually"; dogs: number; kids: number; samples: number }
  | { mode: "none" };

const HOUR_MS = 60 * 60 * 1000;

export function bucketOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getUTCDay()}-${d.getUTCHours()}`;
}

export function computeDisplay(opts: {
  camAt: string | null;
  camDogs: number | null;
  camKids: number | null;
  camHistory?: Record<string, HourBucket>;
  reports?: PlaceReports | null;
  now?: number;
}): Display {
  const now = opts.now ?? Date.now();
  if (opts.camAt && opts.camDogs != null && opts.camKids != null) {
    const t = Date.parse(opts.camAt.endsWith("Z") || opts.camAt.includes("+") ? opts.camAt : `${opts.camAt}Z`);
    if (!Number.isNaN(t) && now - t < HOUR_MS) {
      return { mode: "now", dogs: opts.camDogs, kids: opts.camKids, source: "cam", at: opts.camAt, age: freshnessLabel(opts.camAt, now) };
    }
  }
  const latest = opts.reports?.latest;
  if (latest && now - latest.ts < HOUR_MS) {
    const at = new Date(latest.ts).toISOString();
    return { mode: "now", dogs: latest.dogs, kids: latest.kids, source: "report", at, age: freshnessLabel(at, now) };
  }
  const b = bucketOf(now);
  const parts = [opts.camHistory?.[b], opts.reports?.usual?.[b]].filter(Boolean) as HourBucket[];
  const n = parts.reduce((s, p) => s + p.n, 0);
  if (n > 0) {
    const dogs = parts.reduce((s, p) => s + p.dogs, 0) / n;
    const kids = parts.reduce((s, p) => s + p.kids, 0) / n;
    return { mode: "usually", dogs: Math.round(dogs), kids: Math.round(kids), samples: n };
  }
  return { mode: "none" };
}

/** Short age for list rows: "now", "12m". */
export function shortAge(d: Display): string {
  if (d.mode !== "now") return "";
  const min = d.age.match(/(\d+) min/);
  return min ? `${min[1]}m` : "now";
}
