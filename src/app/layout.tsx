import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { dictionaries, htmlLang, isLang, STORAGE_KEY, type Lang } from "../lib/copy";
import { LanguageProvider } from "../lib/i18n";
import { getStatus } from "../lib/queries";
import { ensureReady } from "../lib/ready";
import { Shell } from "../components/Shell";
import "./globals.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f3f1eb",
};

export async function generateMetadata(): Promise<Metadata> {
  const lang = await readLang();
  return {
    title: dictionaries[lang].meta.title,
    description: dictionaries[lang].meta.description,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await ensureReady();
  const lang = await readLang();
  const status = await getStatus();
  return (
    <html lang={htmlLang(lang)}>
      <body>
        <LanguageProvider initialLang={lang}>
          <Shell status={status}>{children}</Shell>
        </LanguageProvider>
      </body>
    </html>
  );
}

async function readLang(): Promise<Lang> {
  const store = await cookies();
  const value = store.get(STORAGE_KEY)?.value;
  return isLang(value) ? value : "zh";
}
