import { ImageResponse } from "next/og";

export const dynamic = "force-static";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#12100c",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 40,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 88,
            color: "#e8a54b",
            fontFamily: "Georgia, serif",
            fontWeight: 700,
            letterSpacing: -4,
          }}
        >
          Dd
        </div>
      </div>
    ),
    size,
  );
}
