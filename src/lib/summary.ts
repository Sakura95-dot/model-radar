import { dictionaries, fill, type Lang } from "./copy";
import { formatContext, formatUsd } from "./format";
import type { ModelDTO } from "./types";

const MEDIA = new Set(["image", "audio", "video"]);

export function isMulti(model: { modalitiesIn: string[]; modalitiesOut: string[] }): boolean {
  return [...model.modalitiesIn, ...model.modalitiesOut].some((item) => MEDIA.has(item));
}

export function traitSentence(lang: Lang, model: ModelDTO): string {
  const labels = dictionaries[lang].trait;
  const parts: string[] = [];
  if (model.reasoning) parts.push(labels.reasoning);
  if (model.openWeight) parts.push(labels.open);
  if (isMulti(model)) parts.push(labels.multi);
  if (model.category === "code") parts.push(labels.code);
  if (parts.length === 0) return labels.general;
  const separator = lang === "zh" || lang === "ja" ? "、" : ", ";
  return parts.join(separator);
}

export function modelSummary(lang: Lang, model: ModelDTO): string {
  const copy = dictionaries[lang];
  return fill(copy.summary.model, {
    lab: model.lab,
    name: model.name,
    traits: traitSentence(lang, model),
    ctx: model.contextLength ? formatContext(model.contextLength) : copy.summary.unknownCtx,
    input: formatUsd(model.inputPerMillion, lang),
    output: formatUsd(model.outputPerMillion, lang),
  });
}

export function highlights(lang: Lang, model: ModelDTO): string {
  const labels = dictionaries[lang].highlight;
  const parts: string[] = [];
  if (model.reasoning) parts.push(labels.reasoning);
  if (model.openWeight) parts.push(labels.open);
  if (isMulti(model)) parts.push(labels.multi);
  if (model.category === "code") parts.push(labels.code);
  if (model.contextLength) parts.push(`${labels.context} ${formatContext(model.contextLength)}`);
  return parts.join(" · ") || labels.general;
}

export function modalityLine(lang: Lang, model: ModelDTO): string {
  const copy = dictionaries[lang];
  const separator = lang === "zh" || lang === "ja" ? "、" : ", ";
  const word = (code: string) => {
    if (code in copy.modality && code !== "line" && code !== "unknown") {
      return copy.modality[code as keyof typeof copy.modality];
    }
    return code;
  };
  const input = model.modalitiesIn.map(word).join(separator) || copy.modality.unknown;
  const output = model.modalitiesOut.map(word).join(separator) || copy.modality.unknown;
  return fill(copy.modality.line, { in: input, out: output });
}

export function newsSummary(lang: Lang, item: { lab: string; title: string; sourceId: string }): string {
  const copy = dictionaries[lang].news;
  const intro = item.title.match(/^(?:introducing|announcing)\b[:\s-]*(.*)$/i);
  if (intro) {
    const name = (intro[1] || item.title).trim();
    return fill(copy.introducing, { lab: item.lab, name });
  }
  if (item.sourceId === "meta-llama" || item.sourceId === "deepseek-gh" || /^v?\d+(?:\.\d+)+/i.test(item.title.trim())) {
    return fill(copy.version, { lab: item.lab, title: item.title });
  }
  return fill(copy.general, { lab: item.lab, title: item.title });
}
