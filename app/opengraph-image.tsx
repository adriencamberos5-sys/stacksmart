import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "StackSmart — Bilingual coupon stacks and live register math";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#f5f6f3",
          color: "#111915",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              backgroundColor: "#111915",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            <div
              style={{
                width: 34,
                height: 26,
                borderRadius: 7,
                backgroundColor: "#facc15",
                display: "flex",
                alignItems: "center",
                paddingLeft: 7,
                gap: 6,
              }}
            >
              <div style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: "#111915" }} />
              <div style={{ width: 11, height: 5, borderRadius: 4, backgroundColor: "#111915" }} />
            </div>
          </div>
          <span style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em" }}>StackSmart</span>
          <span
            style={{
              marginLeft: "auto",
              padding: "10px 20px",
              borderRadius: 999,
              backgroundColor: "#ffffff",
              border: "1px solid rgba(17,25,21,0.1)",
              fontSize: 22,
              fontWeight: 700,
              color: "#111915",
            }}
          >
            EN / ES
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 740 }}>
            <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.06, letterSpacing: "-0.03em" }}>
              Coupon stacks &amp; live register math for the aisle.
            </div>
            <div style={{ marginTop: 22, fontSize: 28, color: "rgba(17,25,21,0.68)", fontWeight: 600 }}>
              CVS · Walgreens · H-E-B · Dollar General · Target · Walmart
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: 240,
              height: 220,
              borderRadius: 28,
              backgroundColor: "#facc15",
              color: "#111915",
              boxShadow: "0 18px 40px rgba(17,25,21,0.12)",
            }}
          >
            <div style={{ fontSize: 66, fontWeight: 900, lineHeight: 1, letterSpacing: "-0.04em" }}>FREE</div>
            <div style={{ marginTop: 12, fontSize: 24, fontWeight: 700, opacity: 0.65, textDecoration: "line-through" }}>$6.99</div>
            <div style={{ marginTop: 6, fontSize: 24, fontWeight: 800 }}>100% saved</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 22, fontWeight: 700, color: "#0b8052" }}>
          <span>Live deal discovery</span>
          <span style={{ opacity: 0.35 }}>·</span>
          <span>Aisle Mode</span>
          <span style={{ opacity: 0.35 }}>·</span>
          <span>Installable PWA</span>
        </div>
      </div>
    ),
    size,
  );
}
