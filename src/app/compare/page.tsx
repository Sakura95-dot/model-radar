import { CompareView } from "../../components/CompareView";
import { listModels } from "../../lib/queries";
import { ensureReady } from "../../lib/ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function ComparePage() {
  await ensureReady();
  const models = await listModels();
  return <CompareView models={models} />;
}
