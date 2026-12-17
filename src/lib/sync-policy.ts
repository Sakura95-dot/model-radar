export const COOLDOWN_MS = 45_000;
export const STALE_MS = 5 * 60 * 60 * 1000;

export function shouldCooldown(lastAttemptAt: string | null, now: number): boolean {
  if (!lastAttemptAt) return false;
  const age = now - Date.parse(lastAttemptAt);
  return Number.isFinite(age) && age >= 0 && age < COOLDOWN_MS;
}

export function isStale(lastSuccessAt: string | null, now: number): boolean {
  if (!lastSuccessAt) return true;
  const age = now - Date.parse(lastSuccessAt);
  return !Number.isFinite(age) || age > STALE_MS;
}

export function decideOutcome(sources: { ok: boolean }[]): "done" | "partial" | "failed" {
  if (sources.length === 0) return "failed";
  const ok = sources.filter((source) => source.ok).length;
  if (ok === sources.length) return "done";
  if (ok === 0) return "failed";
  return "partial";
}
