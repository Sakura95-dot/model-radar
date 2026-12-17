"use client";

import { useMemo, useState } from "react";
import { formatContext, formatDate, formatUsd } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { suggestFlagships } from "../lib/scenarios";
import { highlights, modalityLine } from "../lib/summary";
import type { ModelDTO } from "../lib/types";
import { SafeLink } from "./SafeLink";

export function DuelView({ models }: { models: ModelDTO[] }) {
  const { t, lang } = useI18n();
  const options = useMemo(() => models.filter((model) => !model.variant), [models]);
  const suggested = useMemo(() => suggestFlagships(options), [options]);
  const [leftId, setLeftId] = useState(suggested[0] ?? options[0]?.id ?? "");
  const [rightId, setRightId] = useState(suggested[1] ?? options[1]?.id ?? "");
  const [leftQuery, setLeftQuery] = useState("");
  const [rightQuery, setRightQuery] = useState("");
  const byId = useMemo(() => new Map(models.map((model) => [model.id, model])), [models]);
  const left = byId.get(leftId) ?? null;
  const right = byId.get(rightId) ?? null;

  if (options.length === 0) {
    return (
      <>
        <header className="page-head">
          <h1>{t.pages.duel.title}</h1>
          <p className="lead">{t.pages.duel.intro}</p>
        </header>
        <p className="muted">{t.pages.duel.none}</p>
      </>
    );
  }

  const rows: Array<{
    label: string;
    left: string;
    right: string;
    mark: "lower" | "longer" | "higher" | null;
    leftValue: number | null;
    rightValue: number | null;
  }> = [
    { label: t.pages.specs.lab, left: left?.lab ?? "—", right: right?.lab ?? "—", mark: null, leftValue: null, rightValue: null },
    {
      label: t.pages.specs.category,
      left: left ? t.categories[left.category] : "—",
      right: right ? t.categories[right.category] : "—",
      mark: null,
      leftValue: null,
      rightValue: null,
    },
    {
      label: t.pages.specs.released,
      left: formatDate(left?.releasedAt ?? null, lang),
      right: formatDate(right?.releasedAt ?? null, lang),
      mark: null,
      leftValue: null,
      rightValue: null,
    },
    {
      label: t.pages.specs.context,
      left: formatContext(left?.contextLength ?? null),
      right: formatContext(right?.contextLength ?? null),
      mark: "longer",
      leftValue: left?.contextLength ?? null,
      rightValue: right?.contextLength ?? null,
    },
    {
      label: t.pages.specs.maxOutput,
      left: formatContext(left?.maxOutput ?? null),
      right: formatContext(right?.maxOutput ?? null),
      mark: "higher",
      leftValue: left?.maxOutput ?? null,
      rightValue: right?.maxOutput ?? null,
    },
    {
      label: t.pages.specs.input,
      left: formatUsd(left?.inputPerMillion ?? null, lang),
      right: formatUsd(right?.inputPerMillion ?? null, lang),
      mark: "lower",
      leftValue: left?.inputPerMillion ?? null,
      rightValue: right?.inputPerMillion ?? null,
    },
    {
      label: t.pages.specs.output,
      left: formatUsd(left?.outputPerMillion ?? null, lang),
      right: formatUsd(right?.outputPerMillion ?? null, lang),
      mark: "lower",
      leftValue: left?.outputPerMillion ?? null,
      rightValue: right?.outputPerMillion ?? null,
    },
    {
      label: t.pages.specs.modalities,
      left: left ? modalityLine(lang, left) : "—",
      right: right ? modalityLine(lang, right) : "—",
      mark: null,
      leftValue: null,
      rightValue: null,
    },
    {
      label: t.pages.specs.reasoning,
      left: left ? (left.reasoning ? t.yes : t.no) : "—",
      right: right ? (right.reasoning ? t.yes : t.no) : "—",
      mark: null,
      leftValue: null,
      rightValue: null,
    },
    {
      label: t.pages.specs.open,
      left: left ? (left.openWeight ? t.yes : t.no) : "—",
      right: right ? (right.openWeight ? t.yes : t.no) : "—",
      mark: null,
      leftValue: null,
      rightValue: null,
    },
    {
      label: t.pages.specs.highlights,
      left: left ? highlights(lang, left) : "—",
      right: right ? highlights(lang, right) : "—",
      mark: null,
      leftValue: null,
      rightValue: null,
    },
  ];

  return (
    <>
      <header className="page-head">
        <h1>{t.pages.duel.title}</h1>
        <p className="lead">{t.pages.duel.intro}</p>
      </header>
      <div className="picks">
        <Picker label={t.pages.duel.modelA} query={leftQuery} onQuery={setLeftQuery} value={leftId} onChange={setLeftId} models={options} searchLabel={t.pages.duel.search} />
        <Picker label={t.pages.duel.modelB} query={rightQuery} onQuery={setRightQuery} value={rightId} onChange={setRightId} models={options} searchLabel={t.pages.duel.search} />
      </div>
      {leftId && leftId === rightId ? <p className="muted">{t.pages.duel.same}</p> : null}
      <div>
        {rows.map((row) => (
          <div className="spec" key={row.label}>
            <div className="k">{row.label}</div>
            <div>
              {row.left}
              {badge(row.mark, row.leftValue, row.rightValue, "left")}
            </div>
            <div>
              {row.right}
              {badge(row.mark, row.leftValue, row.rightValue, "right")}
            </div>
          </div>
        ))}
      </div>
      <div className="toolbar">
        {left ? <SafeLink href={left.sourceUrl}>{left.name} · {t.pages.duel.viewSource}</SafeLink> : null}
        {right ? <SafeLink href={right.sourceUrl}>{right.name} · {t.pages.duel.viewSource}</SafeLink> : null}
      </div>
    </>
  );

  function badge(mark: "lower" | "longer" | "higher" | null, leftValue: number | null, rightValue: number | null, side: "left" | "right") {
    if (!mark || leftValue == null || rightValue == null || leftValue === rightValue) return null;
    const leftWins = mark === "lower" ? leftValue < rightValue : leftValue > rightValue;
    const wins = side === "left" ? leftWins : !leftWins;
    if (!wins) return null;
    const word = mark === "lower" ? t.pages.duel.lower : mark === "longer" ? t.pages.duel.longer : t.pages.duel.higher;
    return <span className="better">{word}</span>;
  }
}

function Picker({
  label,
  query,
  onQuery,
  value,
  onChange,
  models,
  searchLabel,
}: {
  label: string;
  query: string;
  onQuery: (value: string) => void;
  value: string;
  onChange: (value: string) => void;
  models: ModelDTO[];
  searchLabel: string;
}) {
  const needle = query.trim().toLowerCase();
  const matched = needle
    ? models.filter((model) => `${model.lab} ${model.name} ${model.id}`.toLowerCase().includes(needle))
    : models;
  const current = models.find((model) => model.id === value);
  const visible = current && !matched.some((model) => model.id === current.id) ? [current, ...matched] : matched;
  return (
    <label>
      {label}
      <input className="field" value={query} onChange={(event) => onQuery(event.target.value)} placeholder={searchLabel} aria-label={`${label} ${searchLabel}`} />
      <select className="field" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
        {visible.map((model) => (
          <option key={model.id} value={model.id}>
            {model.lab} · {model.name}
          </option>
        ))}
      </select>
    </label>
  );
}
