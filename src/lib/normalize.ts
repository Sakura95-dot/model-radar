import type { Category, ModelDTO, ReleaseKind } from "./types";
import { clipText } from "./rss";
import { modelsDevUrl, openRouterUrl } from "./url";

export const MAIN_LABS = ["OpenAI", "Anthropic", "Google", "xAI", "Meta", "DeepSeek"] as const;

const LAB_BY_PROVIDER: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  "x-ai": "xAI",
  xai: "xAI",
  meta: "Meta",
  "meta-llama": "Meta",
  deepseek: "DeepSeek",
};

const PROVIDER_NAMES: Record<string, string> = {
  qwen: "Qwen",
  mistralai: "Mistral",
  moonshotai: "Moonshot",
  nvidia: "NVIDIA",
  cohere: "Cohere",
  perplexity: "Perplexity",
  amazon: "Amazon",
  "z-ai": "Z.ai",
  minimax: "MiniMax",
  tencent: "Tencent",
  xiaomi: "Xiaomi",
  ai21: "AI21",
  microsoft: "Microsoft",
  inflection: "Inflection",
  "aion-labs": "Aion Labs",
  inclusionai: "InclusionAI",
};

const MEDIA_NAME = /(imagen|dall-?e|flux|lyria|whisper|\btts\b|sora|stable-?diffusion|sdxl|grok-imagine|video-gen|image-gen)/i;
const CODE_NAME = /(coder|codestral|codex|starcoder|code-llama|codellama)/i;
const REASON_NAME = /(^|[^a-z0-9])(o1|o3|o4|r1|reasoner)([^a-z0-9]|$)/i;
const VARIANT_NAME = /\((batch|free|nitro|extended|floor|online)\)/i;

export type DevModel = ModelDTO & { deprecated: boolean };

export function isMainLab(lab: string): boolean {
  return (MAIN_LABS as readonly string[]).includes(lab);
}

export function labFromProvider(provider: string): string {
  const key = provider.toLowerCase().replace(/^~/, "");
  return LAB_BY_PROVIDER[key] ?? humanizeProvider(key);
}

export function humanizeProvider(provider: string): string {
  const key = provider.toLowerCase();
  if (PROVIDER_NAMES[key]) return PROVIDER_NAMES[key];
  if (LAB_BY_PROVIDER[key]) return LAB_BY_PROVIDER[key];
  return key
    .replace(/[-_]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
    .replace(/\bAi\b/g, "AI")
    .replace(/\bMl\b/g, "ML")
    .replace(/\bIbm\b/g, "IBM")
    .replace(/\bLlm\b/g, "LLM");
}

export function displayName(name: string): string {
  const index = name.indexOf(":");
  if (index > 0 && index <= 32) {
    const rest = name.slice(index + 1).trim();
    if (rest.length >= 2) return rest;
  }
  return name.trim();
}

export function normName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function perMillionFromTokenRate(raw: unknown): number | null {
  const value = finite(raw);
  if (value == null) return null;
  return roundMoney(value * 1_000_000);
}

export function perMillionDirect(raw: unknown): number | null {
  const value = finite(raw);
  if (value == null) return null;
  return roundMoney(value);
}

export function roundMoney(value: number): number {
  if (value === 0) return 0;
  const digits = value >= 1 ? 4 : 6;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function categorize(input: {
  id: string;
  name: string;
  reasoning: boolean;
  openWeight: boolean;
  modalitiesIn: string[];
  modalitiesOut: string[];
}): Category {
  const blob = `${input.id} ${input.name}`;
  const outputsMedia = input.modalitiesOut.some((item) => item === "image" || item === "audio" || item === "video");
  if (MEDIA_NAME.test(blob) || outputsMedia) return "multimodal";
  if (CODE_NAME.test(blob)) return "code";
  if (input.reasoning || REASON_NAME.test(blob)) return "reasoning";
  const inputsMedia = input.modalitiesIn.some((item) => item === "image" || item === "audio" || item === "video");
  if (inputsMedia) return "multimodal";
  if (input.openWeight) return "open";
  return "general";
}

export function categoryFromText(text: string): Category {
  const value = text.toLowerCase();
  if (/imagen|lyria|\bsora\b|whisper|\btts\b|multimodal|\bvision\b|\bvideo\b|\baudio\b|\bimage\b/.test(value)) {
    return "multimodal";
  }
  if (/codex|coder|coding|code generation|swe-bench/.test(value)) return "code";
  if (/reason|thinking|\bo1\b|\bo3\b|\br1\b|\bopus\b/.test(value)) return "reasoning";
  if (/open[- ]weight|open[- ]source|\bweights\b|\bllama\b/.test(value)) return "open";
  return "general";
}

export function mapOpenRouter(raw: unknown): ModelDTO | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = typeof row.id === "string" ? row.id.trim() : "";
  if (!id || id.startsWith("openrouter/") || id.startsWith("~")) return null;
  const provider = id.split("/")[0] ?? "";
  if (!provider || provider.startsWith("~")) return null;
  const rawName = typeof row.name === "string" && row.name.trim() ? row.name : id;
  const name = clipText(displayName(rawName), 160);
  const pricing = asRecord(row.pricing);
  const architecture = asRecord(row.architecture);
  const top = asRecord(row.top_provider);
  const modalities = splitModality(architecture);
  const reasoning = row.reasoning != null && typeof row.reasoning === "object";
  const openWeight = row.is_open_weight === true;
  const model: ModelDTO = {
    id: id.slice(0, 200),
    name,
    lab: labFromProvider(provider),
    provider,
    category: "general",
    contextLength: positiveInt(row.context_length) ?? positiveInt(top.context_length),
    maxOutput: positiveInt(top.max_completion_tokens),
    inputPerMillion: perMillionFromTokenRate(pricing.prompt),
    outputPerMillion: perMillionFromTokenRate(pricing.completion),
    releasedAt: unixIso(row.created),
    original: clipText(typeof row.description === "string" ? row.description : ""),
    modalitiesIn: modalities.input,
    modalitiesOut: modalities.output,
    openWeight,
    reasoning,
    variant: id.includes(":") || VARIANT_NAME.test(rawName),
    sourceUrl: openRouterUrl(id),
    sourceName: "OpenRouter",
  };
  model.category = categorize(model);
  return model;
}

export function mapModelsDev(providerId: string, raw: unknown): DevModel | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = typeof row.id === "string" ? row.id.trim() : "";
  const provider = providerId.trim().toLowerCase();
  if (!id || !provider || provider.startsWith("~")) return null;
  const name = clipText(typeof row.name === "string" && row.name.trim() ? row.name : id, 160);
  const limit = asRecord(row.limit);
  const cost = asRecord(row.cost);
  const modalities = splitDevModalities(row.modalities);
  const reasoning = row.reasoning === true || (row.reasoning != null && typeof row.reasoning === "object");
  const openWeight = row.open_weights === true;
  const model: DevModel = {
    id: `modelsdev:${provider}:${id}`.slice(0, 200),
    name,
    lab: labFromProvider(provider),
    provider,
    category: "general",
    contextLength: positiveInt(limit.context),
    maxOutput: positiveInt(limit.output),
    inputPerMillion: cost ? perMillionDirect(cost.input) : null,
    outputPerMillion: cost ? perMillionDirect(cost.output) : null,
    releasedAt: dateOnly(row.release_date),
    original: clipText(typeof row.description === "string" ? row.description : ""),
    modalitiesIn: modalities.input,
    modalitiesOut: modalities.output,
    openWeight,
    reasoning,
    variant: id.includes(":") || VARIANT_NAME.test(name),
    sourceUrl: modelsDevUrl(provider, id),
    sourceName: "Models.dev",
    deprecated: row.status === "deprecated",
  };
  model.category = categorize(model);
  return model;
}

export function mergeCatalog(primary: ModelDTO[] | null, extra: DevModel[] | null): ModelDTO[] {
  const dev = extra ?? [];
  const index = new Map<string, DevModel>();
  for (const model of dev) index.set(`${model.lab}:${normName(model.name)}`, model);
  if (primary && primary.length > 0) {
    const merged = primary.map((model) => withCategory(enrich(model, index.get(`${model.lab}:${normName(model.name)}`))));
    const seen = new Set(merged.map((model) => `${model.lab}:${normName(model.name)}`));
    for (const model of dev) {
      if (!isMainLab(model.lab) || model.deprecated || model.variant) continue;
      const key = `${model.lab}:${normName(model.name)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(withCategory(stripDev(model)));
    }
    return dedupe(merged);
  }
  return dedupe(dev.filter((model) => isMainLab(model.lab) && !model.deprecated).map((model) => withCategory(stripDev(model))));
}

export function catalogReleases(models: ModelDTO[], now = Date.now()): Omit<import("./types").ReleaseDTO, "model">[] {
  const cutoff = now - 180 * 24 * 60 * 60 * 1000;
  return models
    .filter((model) => !model.variant && model.releasedAt && Date.parse(model.releasedAt) >= cutoff)
    .sort((a, b) => (b.releasedAt ?? "").localeCompare(a.releasedAt ?? ""))
    .slice(0, 60)
    .map((model) => ({
      id: `catalog:${model.id}`,
      lab: model.lab,
      category: model.category,
      kind: "model" as ReleaseKind,
      title: model.name,
      original: model.original,
      url: model.sourceUrl,
      publishedAt: model.releasedAt,
      sourceId: "catalog",
      modelId: model.id,
    }));
}

function enrich(model: ModelDTO, extra?: DevModel): ModelDTO {
  if (!extra) return model;
  return {
    ...model,
    releasedAt: extra.releasedAt ?? model.releasedAt,
    contextLength: model.contextLength ?? extra.contextLength,
    maxOutput: model.maxOutput ?? extra.maxOutput,
    inputPerMillion: model.inputPerMillion ?? extra.inputPerMillion,
    outputPerMillion: model.outputPerMillion ?? extra.outputPerMillion,
    original: model.original || extra.original,
    reasoning: model.reasoning || extra.reasoning,
    openWeight: model.openWeight || extra.openWeight,
    modalitiesIn: model.modalitiesIn.length > 0 ? model.modalitiesIn : extra.modalitiesIn,
    modalitiesOut: model.modalitiesOut.length > 0 ? model.modalitiesOut : extra.modalitiesOut,
  };
}

function withCategory(model: ModelDTO): ModelDTO {
  return { ...model, category: categorize(model) };
}

function stripDev(model: DevModel): ModelDTO {
  const { deprecated: _deprecated, ...rest } = model;
  return rest;
}

function dedupe(models: ModelDTO[]): ModelDTO[] {
  const map = new Map<string, ModelDTO>();
  for (const model of models) {
    const key = `${model.lab}:${normName(model.name)}:${model.variant ? "v" : "m"}`;
    const previous = map.get(key);
    map.set(key, previous ? better(previous, model) : model);
  }
  return [...map.values()];
}

function better(a: ModelDTO, b: ModelDTO): ModelDTO {
  const score = (model: ModelDTO) =>
    (model.inputPerMillion != null ? 4 : 0) +
    (model.releasedAt ? 2 : 0) +
    (model.contextLength ? 1 : 0) +
    (model.variant ? 0 : 3);
  if (score(a) !== score(b)) return score(b) > score(a) ? b : a;
  const left = a.releasedAt ?? "";
  const right = b.releasedAt ?? "";
  if (left !== right) return right > left ? b : a;
  return (b.contextLength ?? 0) > (a.contextLength ?? 0) ? b : a;
}

function splitModality(architecture: Record<string, unknown>): { input: string[]; output: string[] } {
  const inputs = stringList(architecture.input_modalities);
  const outputs = stringList(architecture.output_modalities);
  if (inputs.length > 0 || outputs.length > 0) {
    return { input: inputs, output: outputs.length > 0 ? outputs : ["text"] };
  }
  const modality = typeof architecture.modality === "string" ? architecture.modality : "";
  const [input, output] = modality.split("->");
  return { input: plusList(input), output: plusList(output) };
}

function splitDevModalities(value: unknown): { input: string[]; output: string[] } {
  const record = asRecord(value);
  return {
    input: stringList(record.input),
    output: stringList(record.output),
  };
}

function plusList(value: string | undefined): string[] {
  return (value ?? "")
    .split("+")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function finite(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

function positiveInt(value: unknown): number | null {
  const number = finite(value);
  if (number == null || number <= 0) return null;
  return Math.round(number);
}

function unixIso(value: unknown): string | null {
  const seconds = positiveInt(value);
  if (seconds == null) return null;
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function dateOnly(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
