import "server-only";
import { startScheduler } from "./scheduler";
import { seedIfEmpty } from "./store";

const globalState = globalThis as { modelRadarReady?: Promise<void> };

export function ensureReady(): Promise<void> {
  globalState.modelRadarReady ??= (async () => {
    await seedIfEmpty();
    startScheduler();
  })().catch((error: unknown) => {
    globalState.modelRadarReady = undefined;
    throw error;
  });
  return globalState.modelRadarReady;
}
