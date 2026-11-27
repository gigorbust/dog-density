import type { TrendPoint } from "@/lib/types";

export function Sparkline({ points }: { points: TrendPoint[] }) {
  if (!points.length) return null;
  const max = Math.max(1, ...points.map((p) => Math.max(p.dogs, p.kids)));
  return (
    <div className="spark" aria-hidden="true">
      {points.map((p, i) => (
        <i
          key={`${p.t}-${i}`}
          className={p.kids > p.dogs ? "kids" : undefined}
          style={{ height: `${(Math.max(p.dogs, p.kids) / max) * 100}%` }}
          title={`${p.t}: ${p.dogs} dogs, ${p.kids} kids`}
        />
      ))}
    </div>
  );
}
