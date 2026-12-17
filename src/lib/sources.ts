import { catalogReleases, categoryFromText, mapModelsDev, mapOpenRouter, mergeCatalog, type DevModel } from "./normalize";
import { clipText, hashUrl, parseFeed, type FeedItem } from "./rss";
import type { GatherResult, ModelDTO, ReleaseDTO, SourceDTO } from "./types";
import { hostAllowed, safeHttpUrl } from "./url";

const USER_AGENT = "Mozilla/5.0 (compatible; ModelRadar/1.0; +https://models.dev)";

class FetchError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

type NewsSource = {
  id: string;
  lab: string;
  urls: string[];
  match: RegExp;
  limit: number;
  keepAll?: boolean;
  titleOnly?: boolean;
  exclude?: RegExp;
};

const NEWS: NewsSource[] = [
  {
    id: "openai-news",
    lab: "OpenAI",
    urls: ["https://openai.com/news/rss.xml"],
    match:
      /^(?:introducing\s+)?(?:gpt|chatgpt|sora|dall-?e|whisper|codex|images|o[134])[-‐‑–—\s]?\d|\bintroducing\s+(?:gpt|sora|codex|images|dall-?e|whisper|o[134])\b/i,
    limit: 8,
    titleOnly: true,
    exclude: /^(how|meet|why|what)\b/i,
  },
  {
    id: "claude-blog",
    lab: "Anthropic",
    urls: ["https://claude.com/blog/rss.xml"],
    match: /\b(?:opus|sonnet|haiku)\b|\bclaude\s+\d|\bmodels?\b/i,
    limit: 8,
    titleOnly: true,
  },
  {
    id: "deepmind",
    lab: "Google",
    urls: ["https://deepmind.google/blog/rss.xml"],
    match: /gemini|gemma|lyria|veo|imagen|\bmodel\b|reasoning/i,
    limit: 8,
    titleOnly: true,
  },
  {
    id: "google-ai",
    lab: "Google",
    urls: ["https://blog.google/technology/ai/rss/"],
    match: /gemini|gemma|veo|imagen|\bmodel\b|palm/i,
    limit: 6,
    titleOnly: true,
    exclude: /analytics|advisor|holiday trends/i,
  },
  {
    id: "hf-blog",
    lab: "Hugging Face",
    urls: ["https://huggingface.co/blog/feed.xml"],
    match: /\bmodel\b|\bllm\b|open[- ]weight|transformer|\bllama\b|\bgpt\b|\brelease\b/i,
    limit: 6,
    titleOnly: true,
  },
  {
    id: "meta-llama",
    lab: "Meta",
    urls: ["https://github.com/meta-llama/llama-models/releases.atom", "https://github.com/meta-llama/llama/releases.atom"],
    match: /.*/,
    limit: 6,
    keepAll: true,
  },
  {
    id: "deepseek-gh",
    lab: "DeepSeek",
    urls: [
      "https://github.com/deepseek-ai/DeepSeek-V3/releases.atom",
      "https://github.com/deepseek-ai/DeepSeek-R1/releases.atom",
    ],
    match: /.*/,
    limit: 6,
    keepAll: true,
  },
  {
    id: "xai-news",
    lab: "xAI",
    urls: ["https://x.ai/news/rss.xml", "https://x.ai/blog/rss.xml", "https://x.ai/feed.xml", "https://x.ai/news/feed.xml"],
    match: /grok|model|\bapi\b/i,
    limit: 6,
  },
];

export async function gather(): Promise<GatherResult> {
  const [openrouter, modelsdev, news] = await Promise.all([
    loadOpenRouter(),
    loadModelsDev(),
    Promise.all(NEWS.map((source) => fetchNews(source))),
  ]);
  const models = mergeCatalog(openrouter.models, modelsdev.models);
  const releases = dedupeReleases([
    ...catalogReleases(models),
    ...news.flatMap((entry) => entry.items),
  ]);
  return {
    models,
    releases,
    sources: [openrouter.source, modelsdev.source, ...news.map((entry) => entry.source)],
  };
}

async function loadOpenRouter(): Promise<{ source: SourceDTO; models: ModelDTO[] | null }> {
  const fetchedAt = new Date().toISOString();
  try {
    const text = await fetchText("https://openrouter.ai/api/v1/models", 25_000);
    const json = JSON.parse(text) as { data?: unknown };
    if (!Array.isArray(json.data)) return { source: sourceRow("openrouter", "catalog", false, "parse", 0, fetchedAt), models: null };
    const models = json.data.map(mapOpenRouter).filter((model): model is ModelDTO => model != null);
    if (models.length === 0) return { source: sourceRow("openrouter", "catalog", false, "empty", 0, fetchedAt), models: null };
    return { source: sourceRow("openrouter", "catalog", true, "ok", models.length, fetchedAt), models };
  } catch (error) {
    return { source: sourceRow("openrouter", "catalog", false, errorCode(error), 0, fetchedAt), models: null };
  }
}

async function loadModelsDev(): Promise<{ source: SourceDTO; models: DevModel[] | null }> {
  const fetchedAt = new Date().toISOString();
  try {
    const text = await fetchText("https://models.dev/api.json", 35_000);
    const json = JSON.parse(text) as Record<string, unknown>;
    const models: DevModel[] = [];
    for (const [key, value] of Object.entries(json)) {
      if (!value || typeof value !== "object") continue;
      const provider = value as { id?: string; models?: Record<string, unknown> };
      const providerId = (provider.id || key).trim();
      if (!providerId || providerId.startsWith("~")) continue;
      for (const model of Object.values(provider.models ?? {})) {
        const mapped = mapModelsDev(providerId, model);
        if (mapped) models.push(mapped);
      }
    }
    if (models.length === 0) return { source: sourceRow("modelsdev", "catalog", false, "empty", 0, fetchedAt), models: null };
    return { source: sourceRow("modelsdev", "catalog", true, "ok", models.length, fetchedAt), models };
  } catch (error) {
    return { source: sourceRow("modelsdev", "catalog", false, errorCode(error), 0, fetchedAt), models: null };
  }
}

async function fetchNews(source: NewsSource): Promise<{ source: SourceDTO; items: Omit<ReleaseDTO, "model">[] }> {
  const fetchedAt = new Date().toISOString();
  const results = await Promise.all(
    source.urls.map(async (url) => {
      try {
        const text = await fetchText(url, 18_000);
        if (!/<(rss|feed)\b/i.test(text.slice(0, 1500))) {
          return { ok: false as const, items: [] as FeedItem[], code: "nofeed" };
        }
        return { ok: true as const, items: parseFeed(text), code: "ok" };
      } catch (error) {
        const code = error instanceof FetchError ? error.code : "network";
        const missing = code === "http:404" || code === "http:403" || code === "http:410";
        return { ok: false as const, items: [] as FeedItem[], code: missing ? "nofeed" : code };
      }
    }),
  );
  const okFetches = results.filter((result) => result.ok);
  if (okFetches.length === 0) {
    const code = results.every((result) => result.code === "nofeed") ? "nofeed" : (results[0]?.code ?? "network");
    return { source: sourceRow(source.id, "news", false, code, 0, fetchedAt), items: [] };
  }
  const merged = dedupeFeed(okFetches.flatMap((result) => result.items));
  const kept = filterNews(merged, source).slice(0, source.limit);
  const failed = results.some((result) => !result.ok);
  const code = kept.length === 0 ? "nomatch" : failed ? "partial" : "ok";
  return {
    source: sourceRow(source.id, "news", true, code, kept.length, fetchedAt),
    items: kept.map((item) => toRelease(item, source)),
  };
}

function filterNews(items: FeedItem[], source: NewsSource): FeedItem[] {
  const cutoff = Date.now() - 730 * 24 * 60 * 60 * 1000;
  return items
    .filter((item) => {
      if (!safeHttpUrl(item.url)) return false;
      if (source.keepAll && /rc\d+\b|\.dev\d*\b|\balpha\b|\bbeta\b/i.test(item.title)) return false;
      const hay = source.titleOnly ? item.title : `${item.title} ${item.summary}`;
      if (!source.keepAll && !source.match.test(hay)) return false;
      if (source.exclude?.test(item.title)) return false;
      if (item.publishedAt && Date.parse(item.publishedAt) < cutoff) return false;
      return true;
    })
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

function toRelease(item: FeedItem, source: NewsSource): Omit<ReleaseDTO, "model"> {
  const url = safeHttpUrl(item.url);
  return {
    id: `news:${source.id}:${hashUrl(url)}`,
    lab: source.lab,
    category: categoryFromText(`${item.title} ${item.summary}`),
    kind: "news",
    title: clipText(feedTitle(item), 200),
    original: clipText(item.summary, 360),
    url,
    publishedAt: item.publishedAt,
    sourceId: source.id,
    modelId: null,
  };
}

function dedupeFeed(items: FeedItem[]): FeedItem[] {
  const seen = new Set<string>();
  const out: FeedItem[] = [];
  for (const item of items) {
    const key = item.url.replace(/\/$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function feedTitle(item: FeedItem): string {
  const repo = item.url.match(/github\.com\/[^/]+\/([^/]+)\/releases\//i)?.[1];
  const title = item.title.trim();
  if (repo && /^v?\d/i.test(title)) return `${decodeURIComponent(repo)} ${title}`;
  return item.title;
}

function dedupeReleases(items: Omit<ReleaseDTO, "model">[]): Omit<ReleaseDTO, "model">[] {
  const seen = new Set<string>();
  const out: Omit<ReleaseDTO, "model">[] = [];
  for (const item of items) {
    const key = item.url.replace(/\/$/, "").toLowerCase();
    const titleKey = `${item.lab}:${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
    if (seen.has(key) || seen.has(item.id) || (titleKey.length > 2 && seen.has(titleKey))) continue;
    seen.add(key);
    seen.add(item.id);
    if (titleKey.length > 2) seen.add(titleKey);
    out.push(item);
  }
  return out;
}

function sourceRow(
  id: string,
  kind: "catalog" | "news",
  ok: boolean,
  code: string,
  count: number,
  fetchedAt: string,
): SourceDTO {
  return { id, kind, ok, code, count, fetchedAt };
}

function errorCode(error: unknown): string {
  if (error instanceof FetchError) return error.code;
  if (error instanceof SyntaxError) return "parse";
  return "network";
}

async function fetchText(url: string, timeoutMs: number): Promise<string> {
  let current = url;
  const started = Date.now();
  for (let hop = 0; hop < 3; hop += 1) {
    const remaining = timeoutMs - (Date.now() - started);
    if (remaining <= 0) throw new FetchError("timeout");
    let response: Response;
    try {
      response = await fetch(current, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(remaining),
        headers: {
          "user-agent": USER_AGENT,
          accept: "application/json, application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        },
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "TimeoutError" || name === "AbortError") throw new FetchError("timeout");
      throw new FetchError("network");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new FetchError(`http:${response.status}`);
      const next = new URL(location, current);
      if ((next.protocol !== "https:" && next.protocol !== "http:") || !hostAllowed(next.host)) {
        throw new FetchError("network");
      }
      current = next.toString();
      continue;
    }
    if (!response.ok) throw new FetchError(`http:${response.status}`);
    const text = await response.text();
    if (text.length > 20_000_000) throw new FetchError("parse");
    return text;
  }
  throw new FetchError("network");
}
