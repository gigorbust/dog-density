import type { Profile } from "./profiles";

/** Personalized score from neutral counts. Higher is a better fit. */
export function scoreCounts(
  uniqueDogs: number,
  uniqueKids: number,
  profile: Profile,
): number {
  const counts: Record<string, number> = { dogs: uniqueDogs, kids: uniqueKids };
  let total = 0;
  for (const [stat, cfg] of Object.entries(profile.stats)) {
    if (cfg.direction === "dont_care" || cfg.weight === 0) continue;
    const n = counts[stat] ?? 0;
    const sign = cfg.direction === "more" ? 1 : -1;
    total += sign * cfg.weight * n;
  }
  return total;
}

export function formatScore(score: number | null): string {
  if (score === null || Number.isNaN(score)) return "—";
  const rounded = Math.round(score * 10) / 10;
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}
