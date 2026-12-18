import { aiParseOne } from "@/lib/gemini";
import { parseDealText } from "@/lib/parse";

// Per-instance rate limit; prunes stale IPs so memory stays bounded.
const hits = new Map<string, number[]>();
const LIMIT = 10; // requests per IP per minute
const WINDOW = 60_000;

function limited(ip: string) {
  const now = Date.now();
  if (hits.size > 500) {
    for (const [k, ts] of hits) {
      if (!ts.some((t) => now - t < WINDOW)) hits.delete(k);
    }
  }
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return Response.json({ error: "empty" }, { status: 400 });
  if (text.length > 5000) return Response.json({ error: "too_long" }, { status: 400 });

  const rules = () => Response.json({ source: "rules", draft: parseDealText(text) });
  if (!process.env.GEMINI_API_KEY) return rules();

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return rules();

  try {
    const ai = await aiParseOne(text);
    if (!ai) return rules();
    return Response.json({ source: "ai", draft: ai.draft, es: ai.es });
  } catch (e) {
    console.error("parse-deal AI failed, using rules:", e);
    return rules();
  }
}
