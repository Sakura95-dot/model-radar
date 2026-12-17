"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LANGS } from "../lib/copy";
import { useI18n } from "../lib/i18n";
import type { StatusDTO } from "../lib/types";
import { StatusBar } from "./StatusBar";

export function Shell({ status, children }: { status: StatusDTO; children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const path = usePathname();
  const items = [
    { href: "/", label: t.nav.releases, current: path === "/" },
    { href: "/compare", label: t.nav.compare, current: path.startsWith("/compare") },
    { href: "/duel", label: t.nav.duel, current: path.startsWith("/duel") },
    { href: "/estimate", label: t.nav.estimate, current: path.startsWith("/estimate") },
  ];

  return (
    <>
      <a className="skip" href="#content">
        {t.skip}
      </a>
      <div className="wrap">
        <header className="top">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <span>
              <strong>{t.brand}</strong>
              <small>{t.tagline}</small>
            </span>
          </Link>
          <nav className="nav" aria-label={t.brand}>
            {items.map((item) => (
              <Link key={item.href} href={item.href} aria-current={item.current ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="langs" role="group" aria-label={t.langLabel}>
            {LANGS.map((item) => (
              <button key={item.id} type="button" aria-pressed={lang === item.id} onClick={() => setLang(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </header>
        <StatusBar initial={status} />
        <main id="content">{children}</main>
        <footer className="footer">
          <p>{t.footer}</p>
        </footer>
      </div>
    </>
  );
}
