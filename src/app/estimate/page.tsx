import { EstimateView } from "../../components/EstimateView";
import { listModels } from "../../lib/queries";
import { ensureReady } from "../../lib/ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function EstimatePage() {
  await ensureReady();
  const models = await listModels();
  return <EstimateView models={models} />;
}
