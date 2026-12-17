import "server-only";
import { STALE_MS } from "./sync-policy";
import { syncIfStale } from "./sync";

const globalState = globalThis as { modelRadarScheduler?: boolean };

export function startScheduler(): void {
  if (globalState.modelRadarScheduler) return;
  if (process.env.NEXT_PHASE === "phase-production-build" || process.env.npm_lifecycle_event === "build") return;
  globalState.modelRadarScheduler = true;
  void syncIfStale();
  const timer = setInterval(() => {
    void syncIfStale();
  }, STALE_MS);
  timer.unref?.();
}
