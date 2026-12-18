// Reads a receipt photo with Gemini: what was paid and which store rewards printed.
import { GEMINI_MODEL } from "@/lib/gemini";
import { round2 } from "@/lib/deals";

const MIME = ["image/jpeg", "image/png", "image/webp"];
const MAX_BASE64 = 4_000_000; // ~3 MB image; the app shrinks photos well under this

// shortcut: per-server-instance memory, resets on cold start; move to Vercel KV/Upstash if the key gets abused.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) for (const [k, ts] of hits) if (!ts.some((t) => now - t < 60_000)) hits.delete(k);
  return recent.length > 6;
}

const SCHEMA = {
  type: "object",
  properties: {
    total_paid: { type: "number", description: "final amount charged before tax, after all coupons; 0 if unreadable" },
    rewards: {
      type: "array",
      description: "store rewards printed on or with the receipt: ExtraBucks, Register Rewards, Walgreens Cash, Walmart Cash, Target gift card",
      items: {
        type: "object",
        properties: { type: { type: "string" }, amount: { type: "number" }, expires_at: { type: "string", description: "YYYY-MM-DD or empty" } },
        required: ["type", "amount", "expires_at"],
      },
    },
  },
  required: ["total_paid", "rewards"],
};

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return Response.json({ error: "no_key" }, { status: 501 });

  const body = await req.json().catch(() => null);
  const image = typeof body?.image === "string" ? body.image : "";
  const mime = typeof body?.mime === "string" ? body.mime : "";
  if (!image || image.length > MAX_BASE64 || !MIME.includes(mime)) return Response.json({ error: "bad_image" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return Response.json({ error: "slow_down" }, { status: 429 });

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inline_data: { mime_type: mime, data: image } },
              { text: "This is a US store receipt. Read the total paid before tax and any store rewards it printed. Use only what is printed; never guess." },
            ],
          },
        ],
        generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0 },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const raw = JSON.parse((await res.json()).candidates?.[0]?.content?.parts?.[0]?.text ?? "{}");

    // never trust model output to match the schema
    const num = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? round2(Number(v)) : 0);
    const rewards = (Array.isArray(raw.rewards) ? raw.rewards : [])
      .map((r: Record<string, unknown>) => ({
        type: String(r?.type ?? "").slice(0, 40),
        amount: num(r?.amount),
        expires_at: /^\d{4}-\d{2}-\d{2}$/.test(String(r?.expires_at)) ? String(r.expires_at) : "",
      }))
      .filter((r: { amount: number }) => r.amount > 0)
      .slice(0, 10);
    return Response.json({ total_paid: num(raw.total_paid), rewards });
  } catch (e) {
    console.error("read-receipt failed:", e);
    return Response.json({ error: "ai_failed" }, { status: 502 });
  }
}
