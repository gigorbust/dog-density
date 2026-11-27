import { ImageResponse } from "next/og";

export const dynamic = "force-static";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Og() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#12100c",
          color: "#f3eee4",
          padding: "64px 72px",
          fontFamily: "Georgia, ui-serif, serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 4, textTransform: "uppercase", color: "#e8a54b" }}>
          Dog Density
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 72, lineHeight: 1.05, letterSpacing: -2 }}>
            Who&apos;s at the park right now?
          </div>
          <div style={{ display: "flex", fontSize: 32, marginTop: 20, color: "rgba(243,238,228,0.65)" }}>
            Live dog and kid counts, ranked for what you want.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "rgba(243,238,228,0.5)" }}>
          We count bodies, not faces. Counts are estimates.
        </div>
      </div>
    ),
    size,
  );
}
