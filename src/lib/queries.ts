import "server-only";
import { sql } from "./db";
import type { Category, ModelDTO, ReleaseDTO, SourceDTO, StatusDTO } from "./types";

const SOURCE_ORDER = [
  "openrouter",
  "modelsdev",
  "openai-news",
  "claude-blog",
  "deepmind",
  "google-ai",
  "hf-blog",
  "meta-llama",
  "deepseek-gh",
  "xai-news",
];

const CATEGORIES = new Set<Category>(["reasoning", "code", "multimodal", "open", "general"]);

export async function listModels(): Promise<ModelDTO[]> {
  const rows = await sql<Record<string, unknown>>("select * from models");
  return rows.map(modelFromRow).sort((a, b) => (b.releasedAt ?? "").localeCompare(a.releasedAt ?? "") || a.name.localeCompare(b.name));
}

export async function listReleases(): Promise<ReleaseDTO[]> {
  const rows = await sql<Record<string, unknown>>(
    `select
      r.id, r.lab, r.category, r.kind, r.title, r.original, r.url, r.published_at, r.source_id, r.model_id,
      m.id as m_id, m.name as m_name, m.lab as m_lab, m.provider as m_provider, m.category as m_category,
      m.context_length as m_context, m.max_output as m_max, m.input_per_million as m_input,
      m.output_per_million as m_output, m.released_at as m_released, m.original as m_original,
      m.modalities_in as m_modalities_in, m.modalities_out as m_modalities_out, m.open_weight as m_open,
      m.reasoning as m_reasoning, m.variant as m_variant, m.source_url as m_url, m.source_name as m_source
    from releases r
    left join models m on m.id = r.model_id`,
  );
  return rows
    .map(releaseFromRow)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") || a.title.localeCompare(b.title));
}

export async function getStatus(): Promise<StatusDTO> {
  const stateRows = await sql<Record<string, unknown>>("select * from sync_state where id = 1");
  const counts = await sql<{ model_count: number | string; release_count: number | string }>(
    "select (select count(*)::int from models) as model_count, (select count(*)::int from releases) as release_count",
  );
  const sources = await sql<Record<string, unknown>>("select * from source_status");
  const state = stateRows[0] ?? {};
  const lockUntil = iso(state.lock_until);
  const running = bool(state.running) && lockUntil != null && Date.parse(lockUntil) > Date.now();
  return {
    lastSuccessAt: iso(state.last_success_at),
    lastAttemptAt: iso(state.last_attempt_at),
    running,
    modelCount: Number(counts[0]?.model_count ?? 0),
    releaseCount: Number(counts[0]?.release_count ?? 0),
    outcome: text(state.last_outcome),
    sources: sources
      .map(sourceFromRow)
      .sort((a, b) => orderOf(a.id) - orderOf(b.id) || a.id.localeCompare(b.id)),
  };
}

export async function readSyncState(): Promise<{ lastSuccessAt: string | null; lastAttemptAt: string | null }> {
  const rows = await sql<Record<string, unknown>>(
    "select last_success_at, last_attempt_at from sync_state where id = 1",
  );
  return {
    lastSuccessAt: iso(rows[0]?.last_success_at),
    lastAttemptAt: iso(rows[0]?.last_attempt_at),
  };
}

function modelFromRow(row: Record<string, unknown>): ModelDTO {
  return {
    id: text(row.id),
    name: text(row.name),
    lab: text(row.lab),
    provider: text(row.provider),
    category: category(row.category),
    contextLength: num(row.context_length),
    maxOutput: num(row.max_output),
    inputPerMillion: num(row.input_per_million),
    outputPerMillion: num(row.output_per_million),
    releasedAt: iso(row.released_at),
    original: text(row.original),
    modalitiesIn: list(row.modalities_in),
    modalitiesOut: list(row.modalities_out),
    openWeight: bool(row.open_weight),
    reasoning: bool(row.reasoning),
    variant: bool(row.variant),
    sourceUrl: text(row.source_url),
    sourceName: text(row.source_name),
  };
}

function releaseFromRow(row: Record<string, unknown>): ReleaseDTO {
  const model = row.m_id
    ? modelFromRow({
        id: row.m_id,
        name: row.m_name,
        lab: row.m_lab,
        provider: row.m_provider,
        category: row.m_category,
        context_length: row.m_context,
        max_output: row.m_max,
        input_per_million: row.m_input,
        output_per_million: row.m_output,
        released_at: row.m_released,
        original: row.m_original,
        modalities_in: row.m_modalities_in,
        modalities_out: row.m_modalities_out,
        open_weight: row.m_open,
        reasoning: row.m_reasoning,
        variant: row.m_variant,
        source_url: row.m_url,
        source_name: row.m_source,
      })
    : null;
  return {
    id: text(row.id),
    lab: text(row.lab),
    category: category(row.category),
    kind: row.kind === "news" ? "news" : "model",
    title: text(row.title),
    original: text(row.original),
    url: text(row.url),
    publishedAt: iso(row.published_at),
    sourceId: text(row.source_id),
    modelId: text(row.model_id) || null,
    model,
  };
}

function sourceFromRow(row: Record<string, unknown>): SourceDTO {
  return {
    id: text(row.id),
    kind: row.kind === "news" ? "news" : "catalog",
    ok: bool(row.ok),
    code: text(row.code),
    count: num(row.item_count) ?? 0,
    fetchedAt: iso(row.fetched_at),
  };
}

function orderOf(id: string): number {
  const index = SOURCE_ORDER.indexOf(id);
  return index === -1 ? SOURCE_ORDER.length : index;
}

function category(value: unknown): Category {
  const name = text(value);
  return CATEGORIES.has(name as Category) ? (name as Category) : "general";
}

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function bool(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1 || value === "1";
}

function iso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function list(value: unknown): string[] {
  return text(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
