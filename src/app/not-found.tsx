"use client";

import Link from "next/link";
import { useI18n } from "../lib/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <header className="page-head">
      <h1>{t.notFound.title}</h1>
      <p className="lead">{t.notFound.body}</p>
      <Link href="/">{t.notFound.home}</Link>
    </header>
  );
}
