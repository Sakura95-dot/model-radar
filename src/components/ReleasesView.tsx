"use client";

import { useMemo, useState } from "react";
import { fill } from "../lib/copy";
import { formatDate } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { MAIN_LABS, isMainLab } from "../lib/normalize";
import { modelSummary, newsSummary } from "../lib/summary";
import type { Category, ReleaseDTO } from "../lib/types";
import { SafeLink } from "./SafeLink";

const CATEGORIES: Category[] = ["reasoning", "code", "multimodal", "open", "general"];

export function ReleasesView({ releases }: { releases: ReleaseDTO[] }) {
  const { t, lang } = useI18n();
  const [lab, setLab] = useState("all");
  const [category, setCategory] = useState<"all" | Category>("all");
  const [kind, setKind] = useState<"all" | "model" | "news">("all");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      releases.filter((release) => {
        if (!labMatches(release.lab, lab)) return false;
        if (category !== "all" && release.category !== category) return false;
        if (kind !== "all" && release.kind !== kind) return false;
        if (!query) return true;
        const summary = release.kind === "model" && release.model ? modelSummary(lang, release.model) : newsSummary(lang, release);
        const hay = [release.title, release.lab, release.original, release.model?.name, summary].join(" ").toLowerCase();
        return hay.includes(query);
      }),
    [releases, lab, category, kind, query, lang],
  );

  return (
    <>
      <header className="page-head">
        <h1>{t.pages.releases.title}</h1>
        <p className="lead">{t.pages.releases.intro}</p>
      </header>
      <div className="toolbar">
        <input
          className="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t.filter.search}
          aria-label={t.filter.search}
        />
      </div>
      <div className="toolbar" role="group" aria-label={t.filter.kind}>
        <Chip pressed={kind === "all"} onClick={() => setKind("all")}>{t.kinds.all}</Chip>
        <Chip pressed={kind === "model"} onClick={() => setKind("model")}>{t.kinds.model}</Chip>
        <Chip pressed={kind === "news"} onClick={() => setKind("news")}>{t.kinds.news}</Chip>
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
      <p className="count">{fill(t.pages.releases.showing, { n: String(filtered.length) })}</p>
      {filtered.length === 0 ? <p className="muted">{t.pages.releases.empty}</p> : null}
      <div>
        {filtered.map((release) => {
          const summary = release.kind === "model" && release.model ? modelSummary(lang, release.model) : newsSummary(lang, release);
          const original = (release.model?.original || release.original).trim();
          const showOriginal = lang !== "en" && original.length > 0 && original !== release.title;
          return (
            <article className="release" key={release.id}>
              <time dateTime={release.publishedAt ?? undefined}>{formatDate(release.publishedAt, lang)}</time>
              <div>
                <div className="meta-line">
                  {release.lab} · {release.kind === "model" ? t.kinds.model : t.kinds.news} · {t.categories[release.category]}
                </div>
                <h2>{release.title}</h2>
                <p>{summary}</p>
                {showOriginal ? (
                  <p className="original">
                    {t.pages.releases.original}: {original}
                  </p>
                ) : null}
              </div>
              <SafeLink href={release.url}>{t.pages.releases.viewSource}</SafeLink>
            </article>
          );
        })}
      </div>
    </>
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
