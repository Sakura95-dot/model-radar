"use client";

import { useI18n } from "../lib/i18n";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  return (
    <header className="page-head">
      <h1>{t.error.title}</h1>
      <p className="lead">{t.error.body}</p>
      <button type="button" className="button" onClick={() => reset()}>
        {t.error.retry}
      </button>
    </header>
  );
}
