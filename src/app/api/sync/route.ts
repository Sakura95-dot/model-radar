import { ensureReady } from "../../../lib/ready";
import { syncNow } from "../../../lib/sync";

function allowedWrite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site) return false;
  const origin = request.headers.get("origin");
  return Boolean(origin && origin !== "null");
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!allowedWrite(request)) {
    return Response.json({ outcome: "forbidden", status: null }, { status: 403, headers: { "cache-control": "no-store" } });
  }
  try {
    await ensureReady();
    const result = await syncNow(true);
    const http = result.outcome === "cooldown" ? 429 : result.outcome === "error" ? 500 : 200;
    return Response.json(result, { status: http, headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("sync route", error instanceof Error ? error.name : "error");
    return Response.json({ outcome: "error", status: null }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
