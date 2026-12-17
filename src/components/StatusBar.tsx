"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fill } from "../lib/copy";
import { formatDateTime } from "../lib/format";
import { useI18n } from "../lib/i18n";
import type { StatusDTO } from "../lib/types";

export function StatusBar({ initial }: { initial: StatusDTO }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setStatus(initial);
  }, [initial]);

  useEffect(() => {
    if (!status.running) return;
    const timer = setInterval(() => {
      void fetch("/api/status")
        .then((response) => (response.ok ? response.json() : null))
        .then((body: StatusDTO | null) => {
          if (!body) return;
          setStatus(body);
          if (!body.running) router.refresh();
        })
        .catch(() => undefined);
    }, 3000);
    return () => clearInterval(timer);
  }, [status.running, router]);

  async function refresh() {
    setPending(true);
    setOutcome(null);
    try {
      const response = await fetch("/api/sync", { method: "POST" });
      const body = (await response.json()) as { outcome?: string; status?: StatusDTO | null };
      setOutcome(body.outcome ?? "error");
      if (body.status) setStatus(body.status);
      if (body.outcome === "done" || body.outcome === "partial" || body.outcome === "failed") router.refresh();
    } catch {
      setOutcome("error");
    } finally {
      setPending(false);
    }
  }

  const healthy = status.sources.filter((source) => source.ok && source.code !== "partial").length;
  const when = status.running
    ? t.status.running
    : status.lastSuccessAt
      ? formatDateTime(status.lastSuccessAt, lang)
      : t.status.never;

  return (
    <section className="status" aria-label={t.status.sources}>
      <span>
        {t.status.lastSync} {when}
      </span>
      <span>{fill(t.status.counts, { models: String(status.modelCount), updates: String(status.releaseCount) })}</span>
      <button type="button" className="button quiet" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {t.status.sources} · {fill(t.status.health, { ok: String(healthy), total: String(status.sources.length) })}
      </button>
      <button type="button" className="button" onClick={() => void refresh()} disabled={pending || status.running}>
        {pending || status.running ? t.status.refreshing : t.status.refresh}
      </button>
      {outcome ? (
        <p className="note" role="status">
          {syncText(outcome)}
        </p>
      ) : null}
      {open ? (
        <div className="sources">
          {status.sources.map((source) => (
            <div className="source-row" key={source.id}>
              <span>
                <i className={dotClass(source.ok, source.code)} aria-hidden="true" />
                {sourceName(source.id)}
              </span>
              <span>
                {sourceLabel(source.code)}
                {source.count > 0 ? ` · ${fill(t.status.itemCount, { n: String(source.count) })}` : ""}
                {source.fetchedAt ? ` · ${formatDateTime(source.fetchedAt, lang)}` : ""}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );

  function syncText(value: string): string {
    if (value in t.sync) return t.sync[value as keyof typeof t.sync];
    return t.sync.error;
  }

  function sourceName(id: string): string {
    if (id in t.sourceName) return t.sourceName[id as keyof typeof t.sourceName];
    return id;
  }

  function sourceLabel(code: string): string {
    const [base, detail] = code.split(":");
    const known = base in t.sourceCode ? t.sourceCode[base as keyof typeof t.sourceCode] : t.sourceCode.unknown;
    return detail ? `${known} ${detail}` : known;
  }
}

function dotClass(ok: boolean, code: string): string {
  if (!ok) return "dot bad";
  if (code === "partial") return "dot warn";
  return "dot";
}
