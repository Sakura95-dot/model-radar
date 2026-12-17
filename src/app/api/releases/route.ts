import { listReleases } from "../../../lib/queries";
import { ensureReady } from "../../../lib/ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  await ensureReady();
  const releases = await listReleases();
  return Response.json({ releases }, { headers: { "cache-control": "no-store" } });
}
