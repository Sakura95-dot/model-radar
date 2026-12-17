import { listModels } from "../../../lib/queries";
import { ensureReady } from "../../../lib/ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  await ensureReady();
  const models = await listModels();
  return Response.json({ models }, { headers: { "cache-control": "no-store" } });
}
