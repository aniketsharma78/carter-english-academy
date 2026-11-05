import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Carter English Academy — Learn confidently. Go further.";
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 85,
        background: "#edf4ff",
        color: "#152c47",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 24,
          letterSpacing: 5,
          color: "#0a5ad4",
        }}
      >
        CARTER ENGLISH ACADEMY
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 82,
          lineHeight: 1.06,
          fontWeight: 700,
          marginTop: 40,
          maxWidth: 950,
        }}
      >
        Your next chapter starts with confidence.
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 27,
          marginTop: 35,
          color: "#61758d",
        }}
      >
        IELTS & spoken English with Dr. Emily Carter
      </div>
      <div
        style={{
          position: "absolute",
          right: -80,
          bottom: -160,
          width: 420,
          height: 420,
          border: "3px solid #bdd5f7",
          borderRadius: 500,
          display: "flex",
        }}
      />
    </div>,
    size,
  );
}
