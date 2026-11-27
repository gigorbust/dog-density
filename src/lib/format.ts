export function parseIso(ts: string): Date {
  return new Date(ts.endsWith("Z") || ts.includes("+") ? ts : `${ts}Z`);
}

export function freshnessLabel(ts: string | null | undefined, now = Date.now()): string {
  if (!ts) return "no update yet";
  const then = parseIso(ts).getTime();
  if (Number.isNaN(then)) return "unknown age";
  const sec = Math.max(0, (now - then) / 1000);
  if (sec < 90) return "just now";
  if (sec < 3600) return `updated ${Math.round(sec / 60)} min ago`;
  const hours = sec / 3600;
  if (sec < 86400) {
    const h = hours < 10 ? `${hours.toFixed(1)}h` : `${Math.round(hours)}h`;
    return `last check ${h} ago`;
  }
  const days = Math.round(sec / 86400);
  return `last check ${days}d ago`;
}

export function isStale(ts: string | null | undefined, now = Date.now()): boolean {
  if (!ts) return true;
  const then = parseIso(ts).getTime();
  if (Number.isNaN(then)) return true;
  return now - then >= 60 * 60 * 1000;
}

export function noun(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function placeSubtitle(place: {
  city: string | null;
  state: string | null;
  country: string | null;
  kind: string;
  test?: boolean;
}): string {
  const bits = [place.city, place.state].filter(Boolean);
  if (!bits.length && place.country) bits.push(place.country);
  if (place.test) bits.unshift("Test cam");
  else if (place.kind === "dog_beach") bits.unshift("Dog beach");
  else if (place.kind === "dog_friendly") bits.unshift("Dog-friendly");
  return bits.join(" · ");
}

export function shareCopy(opts: {
  name: string;
  uniqueDogs: number | null;
  uniqueKids: number | null;
  dogsNow: number | null;
  kidsNow: number | null;
  stale: boolean;
  hasSnapshot: boolean;
  signal: string;
  freshness: string;
}): { title: string; text: string } {
  const { name } = opts;
  if (opts.hasSnapshot && opts.dogsNow != null && opts.kidsNow != null && !opts.stale) {
    const title = `${noun(opts.dogsNow, "dog", "dogs")} at ${name} right now`;
    return {
      title,
      text: `${title}. ${noun(opts.uniqueDogs ?? 0, "dog", "dogs")} and ${noun(opts.uniqueKids ?? 0, "kid", "kids")} in the past hour. Counted by Dog Density.`,
    };
  }
  if (opts.hasSnapshot && opts.uniqueDogs != null && opts.uniqueKids != null) {
    const title = `${name}: ${noun(opts.uniqueDogs, "dog", "dogs")}, ${noun(opts.uniqueKids, "kid", "kids")}`;
    return {
      title,
      text: `${title} — ${opts.freshness}. Counts are estimates. Dog Density.`,
    };
  }
  if (opts.signal === "park_cam") {
    return {
      title: `${name} has a live dog-park cam`,
      text: `${name} has a live dog-park cam. No count yet — Dog Density.`,
    };
  }
  return {
    title: `${name}: no live data yet`,
    text: `${name}: no live data yet. Dog Density is counting dogs and kids at parks.`,
  };
}
