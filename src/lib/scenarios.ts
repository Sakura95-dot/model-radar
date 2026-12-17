import { isMainLab, MAIN_LABS } from "./normalize";
import { isMulti } from "./summary";
import { monthlyCost } from "./format";
import type { ModelDTO } from "./types";

export type ScenarioId = "reasoning" | "code" | "value" | "long" | "multi";

const SMALL = /mini|nano|flash|haiku|lite|small|tiny|turbo/i;
const CODE = /coder|codestral|codex|starcoder|code-llama|codellama/i;

export function suggestFlagships(models: ModelDTO[]): string[] {
  const ids: string[] = [];
  for (const lab of MAIN_LABS) {
    const pool = models.filter((model) => model.lab === lab && !model.variant && model.inputPerMillion != null);
    const preferred = pool.filter((model) => !SMALL.test(model.name) && model.category !== "multimodal");
    const list = (preferred.length > 0 ? preferred : pool).slice().sort(byDateDesc);
    if (list[0]) ids.push(list[0].id);
  }
  return ids;
}

export function matchScenario(models: ModelDTO[], id: ScenarioId, inputMillions: number, outputMillions: number): ModelDTO[] {
  const fresh = models.filter((model) => !model.variant);
  if (id === "value") {
    return fresh
      .filter((model) => {
        const priced = (model.inputPerMillion ?? 0) > 0 || (model.outputPerMillion ?? 0) > 0;
        const textOut = model.modalitiesOut.length === 0 || model.modalitiesOut.includes("text");
        return (model.contextLength ?? 0) >= 128_000 && model.inputPerMillion != null && model.outputPerMillion != null && priced && textOut;
      })
      .sort((a, b) => {
        const delta = cost(a, inputMillions, outputMillions) - cost(b, inputMillions, outputMillions);
        return delta || (b.contextLength ?? 0) - (a.contextLength ?? 0);
      })
      .slice(0, 6);
  }
  if (id === "long") {
    return fresh
      .filter((model) => (model.contextLength ?? 0) >= 128_000)
      .sort((a, b) => (b.contextLength ?? 0) - (a.contextLength ?? 0) || byDateDesc(a, b))
      .slice(0, 6);
  }
  if (id === "code") return pickCode(fresh);
  if (id === "multi") return diverse(fresh.filter((model) => isMulti(model)), 6);
  return diverse(fresh.filter((model) => model.reasoning || model.category === "reasoning"), 6);
}

export function otherLab(lab: string): boolean {
  return !isMainLab(lab);
}

function pickCode(models: ModelDTO[]): ModelDTO[] {
  const picked: ModelDTO[] = [];
  for (const lab of MAIN_LABS) {
    const pool = models.filter((model) => model.lab === lab);
    const named = pool.filter((model) => CODE.test(`${model.id} ${model.name}`));
    const flags = pool.filter((model) => !SMALL.test(model.name) && model.category !== "multimodal");
    const choice = newest(named) ?? newest(flags);
    if (choice) picked.push(choice);
  }
  return picked.slice(0, 6);
}

function diverse(models: ModelDTO[], limit: number): ModelDTO[] {
  const sorted = models.slice().sort(byDateDesc);
  const picked: ModelDTO[] = [];
  const seen = new Set<string>();
  for (const model of sorted) {
    if (seen.has(model.lab)) continue;
    seen.add(model.lab);
    picked.push(model);
    if (picked.length >= limit) return picked;
  }
  for (const model of sorted) {
    if (picked.includes(model)) continue;
    picked.push(model);
    if (picked.length >= limit) break;
  }
  return picked;
}

function newest(models: ModelDTO[]): ModelDTO | null {
  return models.slice().sort(byDateDesc)[0] ?? null;
}

function byDateDesc(a: ModelDTO, b: ModelDTO): number {
  return (b.releasedAt ?? "").localeCompare(a.releasedAt ?? "");
}

function cost(model: ModelDTO, inputMillions: number, outputMillions: number): number {
  return monthlyCost(model.inputPerMillion ?? 0, model.outputPerMillion ?? 0, inputMillions, outputMillions);
}
