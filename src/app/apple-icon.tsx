import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The home-screen icon: the pot logo on the app's near-white, as iOS wants an opaque PNG. */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#fafaf9",
      }}
    >
      <svg
        width="120"
        height="120"
        viewBox="0 0 32 32"
        fill="none"
        stroke="#6b4fbb"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14.85 14 L21.14 3.93 A1.4 1.4 0 0 1 23.52 5.41 L18.15 14" />
        <path d="M4.5 14 H27.5" />
        <path d="M6.5 14 V21.5 A4.5 4.5 0 0 0 11 26 H21 A4.5 4.5 0 0 0 25.5 21.5 V14" />
        <path d="M3.5 17.5 H6.5 M25.5 17.5 H28.5" />
      </svg>
    </div>,
    size,
  );
}
