"use client";

import { useMemo, useState } from "react";
import { fill } from "../lib/copy";
import { formatContext, formatDate, formatUsd } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { MAIN_LABS, isMainLab } from "../lib/normalize";
import { suggestFlagships } from "../lib/scenarios";
import { highlights } from "../lib/summary";
import type { Category, ModelDTO } from "../lib/types";
import { PriceChart } from "./PriceChart";

const CATEGORIES: Category[] = ["reasoning", "code", "multimodal", "open", "general"];
type SortKey = "name" | "lab" | "releasedAt" | "contextLength" | "inputPerMillion" | "outputPerMillion";

export function CompareView({ models }: { models: ModelDTO[] }) {
  const { t, lang } = useI18n();
  const suggested = useMemo(() => suggestFlagships(models), [models]);
  const [lab, setLab] = useState("all");
  const [category, setCategory] = useState<"all" | Category>("all");
  const [search, setSearch] = useState("");
  const [variants, setVariants] = useState(false);
  const [mode, setMode] = useState<"price" | "context">("price");
  const [selected, setSelected] = useState<string[]>(suggested);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "releasedAt", dir: "desc" });
  const query = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    const rows = models.filter((model) => {
      if (!variants && model.variant) return false;
      if (!labMatches(model.lab, lab)) return false;
      if (category !== "all" && model.category !== category) return false;
      if (!query) return true;
      const hay = [model.name, model.lab, model.id, model.original, highlights(lang, model), t.categories[model.category]]
        .join(" ")
        .toLowerCase();
      return hay.includes(query);
    });
    return rows.sort((a, b) => compareModels(a, b, sort, lang));
  }, [models, variants, lab, category, query, lang, sort, t.categories]);

  const byId = useMemo(() => new Map(models.map((model) => [model.id, model])), [models]);
  const chartModels = selected.map((id) => byId.get(id)).filter((model): model is ModelDTO => model != null).slice(0, 8);
  const addable = models.filter((model) => !selected.includes(model.id) && (variants || !model.variant));

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "name" || key === "lab" ? "asc" : "desc" },
    );
  }

  function addModel(id: string) {
    if (!id || selected.includes(id) || selected.length >= 8) return;
    setSelected((current) => [...current, id]);
  }

  return (
    <>
      <header className="page-head">
        <h1>{t.pages.compare.title}</h1>
        <p className="lead">{t.pages.compare.intro}</p>
      </header>
      <section className="panel">
        <div className="chart-tools">
          <div className="chips" role="group" aria-label={t.pages.compare.chartTitle}>
            <button type="button" className="chip" aria-pressed={mode === "price"} onClick={() => setMode("price")}>
              {t.pages.compare.chartPrice}
            </button>
            <button type="button" className="chip" aria-pressed={mode === "context"} onClick={() => setMode("context")}>
              {t.pages.compare.chartContext}
            </button>
          </div>
          <select className="field" aria-label={t.pages.compare.add} value="" disabled={selected.length >= 8} onChange={(event) => addModel(event.target.value)}>
            <option value="">{t.pages.compare.add}</option>
            {addable.map((model) => (
              <option key={model.id} value={model.id}>
                {model.lab} · {model.name}
              </option>
            ))}
          </select>
        </div>
        <div className="selected" aria-label={t.pages.compare.inChart}>
          {chartModels.map((model) => (
            <button key={model.id} type="button" onClick={() => setSelected((current) => current.filter((id) => id !== model.id))}>
              {model.name} ×
            </button>
          ))}
        </div>
        {selected.length >= 8 ? <p className="caption">{t.pages.compare.max}</p> : null}
        <PriceChart models={chartModels} mode={mode} />
      </section>
      <div className="toolbar">
        <input className="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.filter.search} aria-label={t.filter.search} />
        <label className="check">
          <input type="checkbox" checked={variants} onChange={(event) => setVariants(event.target.checked)} />
          {t.pages.compare.variants}
        </label>
      </div>
      <div className="toolbar" role="group" aria-label={t.filter.lab}>
        <Chip pressed={lab === "all"} onClick={() => setLab("all")}>{t.labs.all}</Chip>
        {MAIN_LABS.map((item) => (
          <Chip key={item} pressed={lab === item} onClick={() => setLab(item)}>{item}</Chip>
        ))}
        <Chip pressed={lab === "other"} onClick={() => setLab("other")}>{t.labs.other}</Chip>
      </div>
      <div className="toolbar" role="group" aria-label={t.filter.category}>
        <Chip pressed={category === "all"} onClick={() => setCategory("all")}>{t.categories.all}</Chip>
        {CATEGORIES.map((item) => (
          <Chip key={item} pressed={category === item} onClick={() => setCategory(item)}>{t.categories[item]}</Chip>
        ))}
      </div>
      <p className="count">{fill(t.pages.compare.showing, { n: String(filtered.length) })}</p>
      <p className="swipe">{t.pages.compare.swipe}</p>
      {filtered.length === 0 ? <p className="muted">{t.pages.compare.empty}</p> : null}
      {filtered.length > 0 ? (
        <div className="table-wrap">
          <table>
            <caption className="sr">{t.pages.compare.title}</caption>
            <thead>
              <tr>
                <SortHead sticky label={t.pages.compare.colModel} active={sort.key === "name"} dir={sort.dir} onClick={() => toggleSort("name")} sortLabel={t.sort.label} />
                <SortHead label={t.pages.compare.colLab} active={sort.key === "lab"} dir={sort.dir} onClick={() => toggleSort("lab")} sortLabel={t.sort.label} />
                <SortHead label={t.pages.compare.colDate} active={sort.key === "releasedAt"} dir={sort.dir} onClick={() => toggleSort("releasedAt")} sortLabel={t.sort.label} />
                <SortHead numeric label={t.pages.compare.colContext} active={sort.key === "contextLength"} dir={sort.dir} onClick={() => toggleSort("contextLength")} sortLabel={t.sort.label} />
                <SortHead numeric label={t.pages.compare.colInput} active={sort.key === "inputPerMillion"} dir={sort.dir} onClick={() => toggleSort("inputPerMillion")} sortLabel={t.sort.label} />
                <SortHead numeric label={t.pages.compare.colOutput} active={sort.key === "outputPerMillion"} dir={sort.dir} onClick={() => toggleSort("outputPerMillion")} sortLabel={t.sort.label} />
                <th className="notes">{t.pages.compare.colHighlights}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((model) => (
                <tr key={model.id}>
                  <td className="sticky">{model.name}</td>
                  <td>{model.lab}</td>
                  <td>{formatDate(model.releasedAt, lang)}</td>
                  <td className="num">{formatContext(model.contextLength)}</td>
                  <td className="num">{formatUsd(model.inputPerMillion, lang)}</td>
                  <td className="num">{formatUsd(model.outputPerMillion, lang)}</td>
                  <td className="notes">{highlights(lang, model)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}

function SortHead({
  label,
  active,
  dir,
  onClick,
  sortLabel,
  numeric,
  sticky,
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  sortLabel: string;
  numeric?: boolean;
  sticky?: boolean;
}) {
  return (
    <th className={`${numeric ? "num" : ""} ${sticky ? "sticky" : ""}`.trim()} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" aria-label={fill(sortLabel, { name: label })} onClick={onClick}>
        {label}
        {active ? (dir === "asc" ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}

function labMatches(lab: string, filter: string): boolean {
  if (filter === "all") return true;
  if (filter === "other") return !isMainLab(lab);
  return lab === filter;
}

function compareModels(a: ModelDTO, b: ModelDTO, sort: { key: SortKey; dir: "asc" | "desc" }, lang: string): number {
  const sign = sort.dir === "asc" ? 1 : -1;
  if (sort.key === "name" || sort.key === "lab") {
    return a[sort.key].localeCompare(b[sort.key], lang) * sign;
  }
  const left = a[sort.key];
  const right = b[sort.key];
  if (left == null && right == null) return a.name.localeCompare(b.name);
  if (left == null) return 1;
  if (right == null) return -1;
  if (typeof left === "number" && typeof right === "number") return (left - right) * sign;
  return String(left).localeCompare(String(right)) * sign;
}
