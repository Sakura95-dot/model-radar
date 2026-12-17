"use client";

import { formatContext, formatUsd } from "../lib/format";
import { useI18n } from "../lib/i18n";
import type { ModelDTO } from "../lib/types";

export function PriceChart({ models, mode }: { models: ModelDTO[]; mode: "price" | "context" }) {
  const { t, lang } = useI18n();
  if (models.length === 0) return <p className="muted">{t.pages.compare.chartEmpty}</p>;
  const max =
    mode === "price"
      ? Math.max(...models.flatMap((model) => [model.inputPerMillion ?? 0, model.outputPerMillion ?? 0]), 0.0001)
      : Math.max(...models.map((model) => model.contextLength ?? 0), 1);

  return (
    <div className="chart" aria-label={t.pages.compare.chartTitle}>
      <p className="legend">
        <i className="swatch in" aria-hidden="true" />
        {mode === "price" ? t.pages.compare.input : t.pages.compare.context}
        {mode === "price" ? (
          <>
            <i className="swatch out" aria-hidden="true" />
            {t.pages.compare.output}
          </>
        ) : null}
      </p>
      <div className="bars">
        {models.map((model) => (
          <div className="bar-row" key={model.id}>
            <div className="bar-name">
              <strong>{model.name}</strong>
              <span>{model.lab}</span>
            </div>
            <div className="tracks">
              {mode === "price" ? (
                <>
                  <Bar width={((model.inputPerMillion ?? 0) / max) * 100} tone="in" label={formatUsd(model.inputPerMillion, lang)} />
                  <Bar width={((model.outputPerMillion ?? 0) / max) * 100} tone="out" label={formatUsd(model.outputPerMillion, lang)} />
                </>
              ) : (
                <Bar width={((model.contextLength ?? 0) / max) * 100} tone="in" label={formatContext(model.contextLength)} />
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="caption">{t.pages.compare.chartCaption}</p>
    </div>
  );
}

function Bar({ width, tone, label }: { width: number; tone: "in" | "out"; label: string }) {
  return (
    <div className="line">
      <span className="meter">
        <i className={tone} style={{ width: `${Math.max(width, 1.5)}%` }} />
      </span>
      <em>{label}</em>
    </div>
  );
}
