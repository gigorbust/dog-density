"use client";

/** Client for the check-ins API ("Report what you see"). Secondary to cam counts. */

export type HourBucket = { dogs: number; kids: number; n: number };
export type ReportRow = { place_id: string; dogs: number; kids: number; ts: number };
export type PlaceReports = { latest: ReportRow | null; usual: Record<string, HourBucket> };

export const REPORTS_API = (process.env.NEXT_PUBLIC_REPORTS_API || "").replace(/\/$/, "");
export const reportsEnabled = Boolean(REPORTS_API);

const DEVICE_KEY = "dogdensity.device";

/** Anonymous random id, kept on this device only. The server stores just its SHA-256. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export async function fetchReports(slugs: string[]): Promise<Record<string, PlaceReports>> {
  if (!reportsEnabled || !slugs.length) return {};
  const out: Record<string, PlaceReports> = {};
  const chunks: string[][] = [];
  for (let i = 0; i < slugs.length; i += 100) chunks.push(slugs.slice(i, i + 100));
  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const res = await fetch(`${REPORTS_API}/reports?places=${chunk.map(encodeURIComponent).join(",")}`);
        if (!res.ok) return;
        const data = (await res.json()) as { places: Record<string, PlaceReports> };
        Object.assign(out, data.places);
      } catch {
        /* reports are optional; cams still show */
      }
    }),
  );
  return out;
}

export type PostResult = { ok: true; id: number; ts: number } | { ok: false; error: string };

export async function postReport(placeId: string, dogs: number, kids: number): Promise<PostResult> {
  try {
    const res = await fetch(`${REPORTS_API}/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ place_id: placeId, dogs, kids, device_id: deviceId() }),
    });
    const data = await res.json();
    if (res.status === 429) return { ok: false, error: "You already reported here recently. Try again in a bit." };
    if (!res.ok) return { ok: false, error: "Couldn't send that report." };
    return { ok: true, id: data.id, ts: data.ts };
  } catch {
    return { ok: false, error: "Couldn't reach the server." };
  }
}

export async function deleteReport(id: number): Promise<boolean> {
  try {
    const res = await fetch(`${REPORTS_API}/reports/${id}`, {
      method: "DELETE",
      headers: { "X-Device-Id": deviceId() },
    });
    return res.ok;
  } catch {
    return false;
  }
}
