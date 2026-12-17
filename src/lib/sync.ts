import "server-only";
import { sql } from "./db";
import { getStatus, readSyncState } from "./queries";
import { gather } from "./sources";
import { persistGather, seedIfEmpty } from "./store";
import { decideOutcome, isStale, shouldCooldown } from "./sync-policy";
import type { StatusDTO } from "./types";

export async function syncNow(manual: boolean): Promise<{ outcome: string; status: StatusDTO | null }> {
  await seedIfEmpty();
  if (manual) {
    const state = await readSyncState();
    if (shouldCooldown(state.lastAttemptAt, Date.now())) {
      return { outcome: "cooldown", status: await safeStatus() };
    }
  }
  const locked = await tryLock();
  if (!locked) return { outcome: "busy", status: await safeStatus() };
  let outcome = "error";
  try {
    const data = await gather();
    const collected = decideOutcome(data.sources);
    outcome = collected;
    await persistGather(data, collected);
  } catch (error) {
    console.error("sync failed", error instanceof Error ? error.name : "error");
    outcome = "error";
    await unlock("error");
  }
  return { outcome, status: await safeStatus() };
}

export async function syncIfStale(): Promise<void> {
  try {
    await seedIfEmpty();
    const state = await readSyncState();
    if (isStale(state.lastSuccessAt, Date.now())) await syncNow(false);
  } catch (error) {
    console.error("scheduled sync failed", error instanceof Error ? error.name : "error");
  }
}

async function tryLock(): Promise<boolean> {
  const now = new Date();
  const until = new Date(now.getTime() + 3 * 60 * 1000).toISOString();
  const rows = await sql<{ id: number }>(
    `update sync_state
     set lock_until = $1::timestamptz, running = true, last_attempt_at = $2::timestamptz
     where id = 1 and (lock_until is null or lock_until < $2::timestamptz)
     returning id`,
    [until, now.toISOString()],
  );
  return rows.length > 0;
}

async function unlock(outcome: string): Promise<void> {
  await sql(
    "update sync_state set running = false, lock_until = $1::timestamptz, last_outcome = $2 where id = 1",
    [new Date().toISOString(), outcome],
  );
}

async function safeStatus(): Promise<StatusDTO | null> {
  try {
    return await getStatus();
  } catch (error) {
    console.error("status read failed", error instanceof Error ? error.name : "error");
    return null;
  }
}
