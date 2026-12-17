import { writeFile } from "node:fs/promises";
import { gather } from "../src/lib/sources";

async function main(): Promise<void> {
const data = await gather();
const openrouter = data.sources.find((source) => source.id === "openrouter");
if (!openrouter?.ok || data.models.length < 40) {
  console.error("snapshot too thin", { openrouter, models: data.models.length });
  process.exit(1);
}

const file = {
  generatedAt: new Date().toISOString(),
  models: data.models,
  releases: data.releases,
  sources: data.sources,
};
await writeFile(new URL("../data/baseline.json", import.meta.url), JSON.stringify(file));
console.log(
  JSON.stringify(
    {
      models: data.models.length,
      releases: data.releases.length,
      sources: data.sources.map((source) => ({
        id: source.id,
        ok: source.ok,
        code: source.code,
        count: source.count,
      })),
    },
    null,
    2,
  ),
);
for (const needle of ["gpt-4.1", "claude-opus", "gemini-2", "grok", "deepseek", "llama-4"]) {
  const matches = data.models.filter((item) => `${item.id} ${item.name}`.toLowerCase().includes(needle)).slice(0, 2);
  for (const model of matches) {
    console.log(
      [model.lab, model.name, model.inputPerMillion, model.outputPerMillion, model.contextLength, model.releasedAt?.slice(0, 10)].join(
        " | ",
      ),
    );
  }
}
const absurd = data.models.filter(
  (model) => (model.inputPerMillion ?? 0) > 500 || ((model.inputPerMillion ?? 0) > 0 && (model.inputPerMillion ?? 0) < 0.0001),
);
if (absurd.length > 20) {
  console.error("price units look wrong", absurd.slice(0, 5).map((model) => [model.name, model.inputPerMillion]));
  process.exit(1);
}
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "error");
  process.exit(1);
});
