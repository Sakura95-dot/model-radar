import assert from "node:assert/strict";
import { test } from "node:test";
import { dictionaries } from "../src/lib/copy";
import { monthlyCost } from "../src/lib/format";
import { categorize, labFromProvider, mapOpenRouter, mergeCatalog, perMillionFromTokenRate, type DevModel } from "../src/lib/normalize";
import { decodeEntities, parseFeed } from "../src/lib/rss";
import { matchScenario, suggestFlagships } from "../src/lib/scenarios";
import { modelSummary, newsSummary } from "../src/lib/summary";
import { decideOutcome, shouldCooldown } from "../src/lib/sync-policy";
import type { ModelDTO } from "../src/lib/types";
import { safeHttpUrl } from "../src/lib/url";

test("token rates become dollars per million tokens", () => {
  assert.equal(perMillionFromTokenRate("0.000002"), 2);
  assert.equal(perMillionFromTokenRate("0.0000125"), 12.5);
  assert.equal(perMillionFromTokenRate("0"), 0);
  assert.equal(perMillionFromTokenRate(""), null);
});

test("labs stay proper names", () => {
  assert.equal(labFromProvider("x-ai"), "xAI");
  assert.equal(labFromProvider("meta-llama"), "Meta");
  assert.equal(labFromProvider("qwen"), "Qwen");
  assert.equal(labFromProvider("particle-ai"), "Particle AI");
  assert.equal(labFromProvider("ibm-granite"), "IBM Granite");
  assert.notEqual(labFromProvider("scaledown"), "其他");
});

test("openrouter mapping keeps the model name and price", () => {
  const model = mapOpenRouter({
    id: "openai/gpt-4.1",
    name: "OpenAI: GPT-4.1",
    created: 1744651385,
    context_length: 1047576,
    description: "A flagship model for coding.",
    pricing: { prompt: "0.000002", completion: "0.000008" },
    architecture: { modality: "text+image->text", input_modalities: ["text", "image"], output_modalities: ["text"] },
    reasoning: null,
    is_open_weight: false,
  });
  assert.ok(model);
  assert.equal(model?.name, "GPT-4.1");
  assert.equal(model?.lab, "OpenAI");
  assert.equal(model?.inputPerMillion, 2);
  assert.equal(model?.outputPerMillion, 8);
  assert.equal(model?.variant, false);
  assert.equal(model?.category, "multimodal");
});

test("reasoning wins over vision for categorization", () => {
  assert.equal(
    categorize({
      id: "openai/o3",
      name: "o3",
      reasoning: true,
      openWeight: false,
      modalitiesIn: ["text", "image"],
      modalitiesOut: ["text"],
    }),
    "reasoning",
  );
});

test("models.dev release date fills a missing catalog date", () => {
  const primary: ModelDTO = {
    id: "openai/gpt-4.1",
    name: "GPT-4.1",
    lab: "OpenAI",
    provider: "openai",
    category: "general",
    contextLength: 1000,
    maxOutput: null,
    inputPerMillion: 2,
    outputPerMillion: 8,
    releasedAt: null,
    original: "",
    modalitiesIn: ["text"],
    modalitiesOut: ["text"],
    openWeight: false,
    reasoning: false,
    variant: false,
    sourceUrl: "https://openrouter.ai/openai/gpt-4.1",
    sourceName: "OpenRouter",
  };
  const extra: DevModel = {
    ...primary,
    id: "modelsdev:openai:gpt-4.1",
    releasedAt: "2025-04-14T00:00:00.000Z",
    sourceName: "Models.dev",
    sourceUrl: "https://models.dev/models/openai/gpt-4.1",
    deprecated: false,
  };
  const merged = mergeCatalog([primary], [extra]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.releasedAt, "2025-04-14T00:00:00.000Z");
  assert.equal(merged[0]?.sourceName, "OpenRouter");
});

test("rss and atom items keep https links only", () => {
  const items = parseFeed(`
    <rss><channel>
      <item><title>Introducing GPT-1</title><link>https://openai.com/news/gpt</link><pubDate>Wed, 16 Dec 2026 17:00:00 GMT</pubDate><description><![CDATA[<p>Hello</p>]]></description></item>
      <item><title>Bad</title><link>javascript:alert(1)</link></item>
    </channel></rss>
    <feed>
      <entry><title>v1.2.0</title><link rel="alternate" href="https://github.com/deepseek-ai/DeepSeek-V3/releases/tag/v1.2.0"/><updated>2026-12-01T00:00:00Z</updated></entry>
    </feed>
  `);
  assert.equal(items.length, 3);
  assert.equal(items[0]?.title, "Introducing GPT-1");
  assert.equal(items[0]?.summary, "Hello");
  assert.match(items[0]?.publishedAt ?? "", /^2026-12-16/);
  assert.equal(items[2]?.url, "https://github.com/deepseek-ai/DeepSeek-V3/releases/tag/v1.2.0");
  assert.equal(decodeEntities("Don&apos;t"), "Don't");
  assert.equal(safeHttpUrl("javascript:alert(1)"), "");
  assert.equal(safeHttpUrl("https://openai.com/news/gpt"), "https://openai.com/news/gpt");
});

test("baseline-style summaries stay in four languages and keep official names", () => {
  const model: ModelDTO = {
    id: "openai/gpt-4.1",
    name: "GPT-4.1",
    lab: "OpenAI",
    provider: "openai",
    category: "general",
    contextLength: 1_000_000,
    maxOutput: 32000,
    inputPerMillion: 2,
    outputPerMillion: 8,
    releasedAt: "2025-04-14T00:00:00.000Z",
    original: "Flagship model for coding and long context.",
    modalitiesIn: ["text"],
    modalitiesOut: ["text"],
    openWeight: false,
    reasoning: false,
    variant: false,
    sourceUrl: "https://openrouter.ai/openai/gpt-4.1",
    sourceName: "OpenRouter",
  };
  const zh = modelSummary("zh", model);
  const en = modelSummary("en", model);
  const ja = modelSummary("ja", model);
  const ko = modelSummary("ko", model);
  for (const text of [zh, en, ja, ko]) {
    assert.match(text, /OpenAI/);
    assert.match(text, /GPT-4.1/);
  }
  assert.match(zh, /上下文/);
  assert.match(en, /Context/);
  assert.match(ja, /コンテキスト/);
  assert.match(ko, /컨텍스트/);
  assert.match(newsSummary("zh", { lab: "OpenAI", title: "Introducing GPT-1", sourceId: "openai-news" }), /宣布推出/);
  assert.match(newsSummary("ja", { lab: "DeepSeek", title: "v1.0.0", sourceId: "deepseek-gh" }), /公開/);
});

test("dictionary shapes match across languages", () => {
  const paths = (value: unknown, prefix = ""): string[] => {
    if (value == null || typeof value !== "object") return [prefix];
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      paths(child, prefix ? `${prefix}.${key}` : key),
    );
  };
  const base = paths(dictionaries.zh).sort();
  for (const lang of ["en", "ja", "ko"] as const) {
    assert.deepEqual(paths(dictionaries[lang]).sort(), base);
  }
});

test("cost ranking and flagship picks", () => {
  const cheap = model({ id: "a", name: "Cheap", lab: "OpenAI", input: 0.1, output: 0.2, context: 200_000 });
  const pricey = model({ id: "b", name: "Pricey", lab: "Anthropic", input: 3, output: 15, context: 200_000 });
  const free = model({ id: "free", name: "Lyria 4", lab: "Google", input: 0, output: 0, context: 1_000_000 });
  free.modalitiesOut = ["text", "audio"];
  const ranked = matchScenario([pricey, free, cheap], "value", 10, 2);
  assert.equal(ranked[0]?.id, "a");
  assert.equal(ranked.some((item) => item.id === "free"), false);
  assert.equal(monthlyCost(2, 8, 20, 4), 72);
  const flags = suggestFlagships([
    cheap,
    model({ id: "mini", name: "GPT Mini", lab: "OpenAI", input: 0.2, output: 0.4, context: 128_000, releasedAt: "2026-12-01T00:00:00.000Z" }),
    pricey,
  ]);
  assert.equal(flags[0], "a");
  assert.ok(flags.includes("b"));
});

test("sync policy bounds repeated collection", () => {
  const now = Date.parse("2026-12-17T16:00:00.000Z");
  assert.equal(shouldCooldown(null, now), false);
  assert.equal(shouldCooldown("2026-12-17T15:59:40.000Z", now), true);
  assert.equal(shouldCooldown("2026-12-17T15:00:00.000Z", now), false);
  assert.equal(decideOutcome([{ ok: true }, { ok: false }]), "partial");
  assert.equal(decideOutcome([{ ok: true }, { ok: true }]), "done");
  assert.equal(decideOutcome([{ ok: false }]), "failed");
});

function model(input: {
  id: string;
  name: string;
  lab: string;
  input: number;
  output: number;
  context: number;
  releasedAt?: string;
}): ModelDTO {
  return {
    id: input.id,
    name: input.name,
    lab: input.lab,
    provider: input.lab.toLowerCase(),
    category: "general",
    contextLength: input.context,
    maxOutput: 8000,
    inputPerMillion: input.input,
    outputPerMillion: input.output,
    releasedAt: input.releasedAt ?? "2026-01-01T00:00:00.000Z",
    original: "",
    modalitiesIn: ["text"],
    modalitiesOut: ["text"],
    openWeight: false,
    reasoning: false,
    variant: false,
    sourceUrl: "https://openrouter.ai/openai/gpt-4.1",
    sourceName: "OpenRouter",
  };
}
