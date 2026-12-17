import { getStatus } from "../../../lib/queries";
import { ensureReady } from "../../../lib/ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  await ensureReady();
  const status = await getStatus();
  return Response.json(status, { headers: { "cache-control": "no-store" } });
}
