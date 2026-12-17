"use client";

import { useMemo, useState } from "react";
import { fill } from "../lib/copy";
import { formatMonthly, monthlyCost } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { matchScenario, type ScenarioId } from "../lib/scenarios";
import { highlights } from "../lib/summary";
import type { ModelDTO } from "../lib/types";
import { SafeLink } from "./SafeLink";

const SCENARIOS: ScenarioId[] = ["reasoning", "code", "value", "long", "multi"];

export function EstimateView({ models }: { models: ModelDTO[] }) {
  const { t, lang } = useI18n();
  const [scenario, setScenario] = useState<ScenarioId>("reasoning");
  const [inputRaw, setInputRaw] = useState("20");
  const [outputRaw, setOutputRaw] = useState("4");
  const inputMillions = parseAmount(inputRaw);
  const outputMillions = parseAmount(outputRaw);
  const matched = useMemo(
    () => matchScenario(models, scenario, inputMillions, outputMillions),
    [models, scenario, inputMillions, outputMillions],
  );
  const presets = [
    { id: "trial", input: "2", output: "0.5", label: t.pages.estimate.presets.trial },
    { id: "daily", input: "20", output: "4", label: t.pages.estimate.presets.daily },
    { id: "batch", input: "200", output: "40", label: t.pages.estimate.presets.batch },
  ];

  return (
    <>
      <header className="page-head">
        <h1>{t.pages.estimate.title}</h1>
        <p className="lead">{t.pages.estimate.intro}</p>
      </header>
      <div className="estimate">
        <div>
          <div className="scenarios" role="group" aria-label={t.pages.estimate.title}>
            {SCENARIOS.map((id) => (
              <button key={id} type="button" aria-pressed={scenario === id} onClick={() => setScenario(id)}>
                <strong>{t.pages.estimate.scenarios[id]}</strong>
                <span>{t.pages.estimate.scenarioText[id]}</span>
              </button>
            ))}
          </div>
          <div className="usage">
            <label>
              {t.pages.estimate.input}
              <input className="field" inputMode="decimal" min={0} max={1000000} value={inputRaw} onChange={(event) => setInputRaw(event.target.value)} />
            </label>
            <label>
              {t.pages.estimate.output}
              <input className="field" inputMode="decimal" min={0} max={1000000} value={outputRaw} onChange={(event) => setOutputRaw(event.target.value)} />
            </label>
            <div className="chips">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="chip"
                  aria-pressed={inputRaw === preset.input && outputRaw === preset.output}
                  onClick={() => {
                    setInputRaw(preset.input);
                    setOutputRaw(preset.output);
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <h2>{scenario === "value" ? t.pages.estimate.headingCost : t.pages.estimate.headingFit}</h2>
          <p className="muted">{t.pages.estimate.reason[scenario]}</p>
          {inputMillions + outputMillions <= 0 ? <p className="muted">{t.pages.estimate.needUsage}</p> : null}
          {matched.length === 0 ? <p className="muted">{t.pages.estimate.empty}</p> : null}
          <div>
            {matched.map((model, index) => {
              const priced = model.inputPerMillion != null && model.outputPerMillion != null;
              const inputCost = priced ? monthlyCost(model.inputPerMillion ?? 0, 0, inputMillions, 0) : 0;
              const outputCost = priced ? monthlyCost(0, model.outputPerMillion ?? 0, 0, outputMillions) : 0;
              return (
                <article className="rank-row" key={model.id}>
                  <span className="rank-no">{index + 1}</span>
                  <div>
                    <h3>{model.name}</h3>
                    <div className="meta-line">
                      {model.lab} · {highlights(lang, model)}
                    </div>
                    <SafeLink href={model.sourceUrl}>{t.pages.releases.viewSource}</SafeLink>
                  </div>
                  <div className="cost">
                    <strong>{priced ? formatMonthly(inputCost + outputCost, lang) : t.pages.estimate.unpriced}</strong>
                    {priced ? (
                      <span>
                        {fill(t.pages.estimate.breakdown, {
                          input: formatMonthly(inputCost, lang),
                          output: formatMonthly(outputCost, lang),
                        })}
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
          <p className="caption">{t.pages.estimate.note}</p>
        </div>
      </div>
    </>
  );
}

function parseAmount(raw: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, 1_000_000);
}
