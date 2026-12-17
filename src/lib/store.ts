import "server-only";
import { baseline } from "./baseline";
import { sql, withTransaction, type Query } from "./db";
import type { GatherResult, ModelDTO, ReleaseDTO, SourceDTO } from "./types";
import { safeHttpUrl } from "./url";

export async function seedIfEmpty(): Promise<void> {
  const existing = await sql<{ id: string }>("select id from models limit 1");
  if (existing.length > 0) return;
  const data = baseline();
  if (data.models.length === 0) return;
  await withTransaction(async (query) => {
    for (const model of data.models) await insertModel(query, model);
    for (const release of data.releases) await insertRelease(query, release);
    for (const source of data.sources) await upsertSource(query, source);
    await query(
      `update sync_state
       set last_success_at = $1::timestamptz,
           last_attempt_at = null,
           lock_until = null,
           running = false,
           model_count = $2,
           release_count = $3,
           last_outcome = 'done'
       where id = 1`,
      [data.generatedAt, data.models.length, data.releases.length],
    );
  });
}

export async function persistGather(data: GatherResult, outcome: "done" | "partial" | "failed"): Promise<void> {
  const newsIds = data.sources.filter((source) => source.kind === "news" && source.ok).map((source) => source.id);
  await withTransaction(async (query) => {
    const existing = await query<{ n: number | string }>("select count(*)::int as n from models");
    const count = Number(existing[0]?.n ?? 0);
    const openrouterOk = data.sources.some((source) => source.id === "openrouter" && source.ok);
    if (data.models.length > 0 && (openrouterOk || count === 0)) {
      await query("delete from releases where kind = $1", ["model"]);
      await query("delete from models");
      for (const model of data.models) await insertModel(query, model);
      for (const release of data.releases.filter((item) => item.kind === "model")) await insertRelease(query, release);
    }
    for (const sourceId of newsIds) await query("delete from releases where source_id = $1", [sourceId]);
    for (const release of data.releases) {
      if (release.kind === "news" && newsIds.includes(release.sourceId)) await insertRelease(query, release);
    }
    for (const source of data.sources) await upsertSource(query, source);
    await query(
      `update sync_state
       set running = false,
           lock_until = $1::timestamptz,
           last_success_at = case when $2::boolean then $1::timestamptz else last_success_at end,
           model_count = (select count(*)::int from models),
           release_count = (select count(*)::int from releases),
           last_outcome = $3
       where id = 1`,
      [new Date().toISOString(), outcome !== "failed", outcome],
    );
  });
}

async function insertModel(query: Query, model: ModelDTO): Promise<void> {
  await query(
    `insert into models (
      id, name, lab, provider, category, context_length, max_output,
      input_per_million, output_per_million, released_at, original,
      modalities_in, modalities_out, open_weight, reasoning, variant,
      source_url, source_name, updated_at
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19
    )
    on conflict (id) do update set
      name = excluded.name,
      lab = excluded.lab,
      provider = excluded.provider,
      category = excluded.category,
      context_length = excluded.context_length,
      max_output = excluded.max_output,
      input_per_million = excluded.input_per_million,
      output_per_million = excluded.output_per_million,
      released_at = excluded.released_at,
      original = excluded.original,
      modalities_in = excluded.modalities_in,
      modalities_out = excluded.modalities_out,
      open_weight = excluded.open_weight,
      reasoning = excluded.reasoning,
      variant = excluded.variant,
      source_url = excluded.source_url,
      source_name = excluded.source_name,
      updated_at = excluded.updated_at`,
    [
      clean(model.id, 200),
      clean(model.name, 160),
      clean(model.lab, 80),
      clean(model.provider, 80),
      model.category,
      model.contextLength,
      model.maxOutput,
      model.inputPerMillion,
      model.outputPerMillion,
      model.releasedAt,
      clean(model.original, 360),
      model.modalitiesIn.join(","),
      model.modalitiesOut.join(","),
      model.openWeight,
      model.reasoning,
      model.variant,
      safeHttpUrl(model.sourceUrl) || "https://openrouter.ai/models",
      clean(model.sourceName, 80),
      new Date().toISOString(),
    ],
  );
}

async function insertRelease(query: Query, release: Omit<ReleaseDTO, "model">): Promise<void> {
  const url = safeHttpUrl(release.url);
  if (!url) return;
  await query(
    `insert into releases (
      id, lab, category, kind, title, original, url, published_at, source_id, model_id, updated_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    on conflict (id) do update set
      lab = excluded.lab,
      category = excluded.category,
      kind = excluded.kind,
      title = excluded.title,
      original = excluded.original,
      url = excluded.url,
      published_at = excluded.published_at,
      source_id = excluded.source_id,
      model_id = excluded.model_id,
      updated_at = excluded.updated_at`,
    [
      clean(release.id, 240),
      clean(release.lab, 80),
      release.category,
      release.kind,
      clean(release.title, 200),
      clean(release.original, 360),
      url,
      release.publishedAt,
      clean(release.sourceId, 80),
      release.modelId ? clean(release.modelId, 200) : null,
      new Date().toISOString(),
    ],
  );
}

async function upsertSource(query: Query, source: SourceDTO): Promise<void> {
  await query(
    `insert into source_status (id, kind, ok, code, item_count, fetched_at)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (id) do update set
       kind = excluded.kind,
       ok = excluded.ok,
       code = excluded.code,
       item_count = excluded.item_count,
       fetched_at = excluded.fetched_at`,
    [source.id, source.kind, source.ok, source.code, source.count, source.fetchedAt],
  );
}

function clean(value: string, max: number): string {
  return value.replace(/\u0000/g, "").trim().slice(0, max);
}
