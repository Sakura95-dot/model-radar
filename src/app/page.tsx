import { ReleasesView } from "../components/ReleasesView";
import { listReleases } from "../lib/queries";
import { ensureReady } from "../lib/ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function Page() {
  await ensureReady();
  const releases = await listReleases();
  return <ReleasesView releases={releases} />;
}
