/**
 * Dog Density check-ins API (secondary data; cam counts always win in the app).
 *
 *   POST   /reports            {place_id, dogs, kids, device_id} -> {id, ts}
 *   GET    /reports?places=a,b -> {now, places: {slug: {latest|null, usual: {bucket: {dogs, kids, n}}}}}
 *   DELETE /reports/:id        header X-Device-Id: <same device_id>  (own reports only)
 *
 * Stored columns: place_id, dogs, kids, ts, device_hash. The raw device_id never
 * touches the DB; only its SHA-256 is stored, so the hash can't be replayed to delete.
 */

export interface Env {
  DB: D1Database;
  ALLOWED_ORIGINS: string;
}

const NOW_WINDOW_MS = 60 * 60 * 1000;
const SAME_PLACE_COOLDOWN_MS = 10 * 60 * 1000;
const DEVICE_DAILY_MAX = 30;
const PLACE_BURST_MAX = 30; // all devices, per place, per 10 min
const MAX_COUNT = 99;
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,120}$/;
const DEVICE_RE = /^[A-Za-z0-9-]{16,64}$/;

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,X-Device-Id",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(req: Request, env: Env, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(req, env) },
  });
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** UTC weekday (0=Sun) and hour; same bucket = same local hour+weekday for a fixed place. */
export function bucketOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getUTCDay()}-${d.getUTCHours()}`;
}

function intIn(v: unknown, lo: number, hi: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null;
}

async function postReport(req: Request, env: Env): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json(req, env, { error: "bad_json" }, 400);
  }
  const place = typeof body.place_id === "string" ? body.place_id : "";
  const deviceId = typeof body.device_id === "string" ? body.device_id : "";
  const dogs = intIn(body.dogs, 0, MAX_COUNT);
  const kids = intIn(body.kids, 0, MAX_COUNT);
  if (!SLUG_RE.test(place) || !DEVICE_RE.test(deviceId) || dogs === null || kids === null) {
    return json(req, env, { error: "invalid" }, 400);
  }
  const deviceHash = await sha256(deviceId);
  const now = Date.now();

  const [samePlace, daily, burst] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE device_hash=? AND place_id=? AND ts>?").bind(
      deviceHash, place, now - SAME_PLACE_COOLDOWN_MS),
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE device_hash=? AND ts>?").bind(
      deviceHash, now - 24 * 3600 * 1000),
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE place_id=? AND ts>?").bind(
      place, now - SAME_PLACE_COOLDOWN_MS),
  ]);
  const n = (r: D1Result) => Number((r.results?.[0] as { n: number } | undefined)?.n ?? 0);
  if (n(samePlace) > 0) return json(req, env, { error: "rate_limited", retry: "10 min per place" }, 429);
  if (n(daily) >= DEVICE_DAILY_MAX) return json(req, env, { error: "rate_limited", retry: "daily limit" }, 429);
  if (n(burst) >= PLACE_BURST_MAX) return json(req, env, { error: "rate_limited", retry: "busy place" }, 429);

  const res = await env.DB.prepare(
    "INSERT INTO reports (place_id, dogs, kids, ts, device_hash) VALUES (?, ?, ?, ?, ?)",
  ).bind(place, dogs, kids, now, deviceHash).run();
  return json(req, env, { id: res.meta.last_row_id, ts: now }, 201);
}

type Row = { place_id: string; dogs: number; kids: number; ts: number };

async function getReports(req: Request, env: Env, url: URL): Promise<Response> {
  const slugs = [...new Set((url.searchParams.get("places") || "").split(",").filter((s) => SLUG_RE.test(s)))].slice(0, 300);
  const now = Date.now();
  const out: Record<string, { latest: Row | null; usual: Record<string, { dogs: number; kids: number; n: number }> }> = {};
  if (!slugs.length) return json(req, env, { now, places: out });

  const marks = slugs.map(() => "?").join(",");
  const rows = (await env.DB.prepare(
    `SELECT place_id, dogs, kids, ts FROM reports WHERE place_id IN (${marks}) ORDER BY ts DESC LIMIT 5000`,
  ).bind(...slugs).all<Row>()).results;

  for (const row of rows) {
    const slot = (out[row.place_id] ||= { latest: null, usual: {} });
    if (now - row.ts < NOW_WINDOW_MS) {
      if (!slot.latest) slot.latest = row; // rows are newest first
      continue; // a live report is "now", not history
    }
    const b = bucketOf(row.ts);
    const u = (slot.usual[b] ||= { dogs: 0, kids: 0, n: 0 });
    u.dogs += row.dogs; // sums; client divides by n
    u.kids += row.kids;
    u.n += 1;
  }
  return json(req, env, { now, places: out });
}

async function deleteReport(req: Request, env: Env, id: number): Promise<Response> {
  const deviceId = req.headers.get("X-Device-Id") || "";
  if (!DEVICE_RE.test(deviceId)) return json(req, env, { error: "invalid" }, 400);
  const res = await env.DB.prepare("DELETE FROM reports WHERE rowid=? AND device_hash=?")
    .bind(id, await sha256(deviceId)).run();
  return json(req, env, { deleted: res.meta.changes }, res.meta.changes ? 200 : 404);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req, env) });
    try {
      if (url.pathname === "/reports" && req.method === "POST") return await postReport(req, env);
      if (url.pathname === "/reports" && req.method === "GET") return await getReports(req, env, url);
      const m = url.pathname.match(/^\/reports\/(\d+)$/);
      if (m && req.method === "DELETE") return await deleteReport(req, env, Number(m[1]));
      if (url.pathname === "/" ) return json(req, env, { ok: true, service: "dog-density-reports" });
      return json(req, env, { error: "not_found" }, 404);
    } catch (err) {
      return json(req, env, { error: "server", detail: String(err) }, 500);
    }
  },
};
