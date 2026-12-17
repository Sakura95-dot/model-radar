import { DuelView } from "../../components/DuelView";
import { listModels } from "../../lib/queries";
import { ensureReady } from "../../lib/ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function DuelPage() {
  await ensureReady();
  const models = await listModels();
  return <DuelView models={models} />;
}
