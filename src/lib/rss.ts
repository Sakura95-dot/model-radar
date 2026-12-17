export type FeedItem = {
  title: string;
  url: string;
  publishedAt: string | null;
  summary: string;
};

export function decodeEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#0*39;|&#x0*27;/gi, "'")
    .replace(/&#(\d+);/g, (_, digits: string) => codePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => codePoint(Number.parseInt(hex, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function codePoint(code: number): string {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return "";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

export function clipText(value: string, max = 360): string {
  const clean = decodeEntities(value).replace(/\u0000/g, "");
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function pickTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return match?.[1]?.trim() ?? "";
}

function pickLink(xml: string): string {
  const tags = [...xml.matchAll(/<link\b([^>]*)\/?>/gi)];
  let fallback = "";
  for (const tag of tags) {
    const attrs = tag[1] ?? "";
    const href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1] ?? "";
    if (!href) continue;
    const rel = attrs.match(/\brel=["']([^"']+)["']/i)?.[1] ?? "";
    if (!rel || rel.split(/\s+/).includes("alternate")) return decodeEntities(href);
    if (!fallback) fallback = href;
  }
  const text = decodeEntities(pickTag(xml, "link"));
  if (text && !text.startsWith("<")) return text;
  return fallback ? decodeEntities(fallback) : "";
}

function toIso(raw: string): string | null {
  const value = decodeEntities(raw);
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function parseFeed(xml: string): FeedItem[] {
  const chunks = xml.split(/<(?:item|entry)\b/i).slice(1);
  const items: FeedItem[] = [];
  for (const chunk of chunks) {
    const body = chunk.split(/<\/(?:item|entry)>/i)[0] ?? chunk;
    const title = clipText(pickTag(body, "title"), 220);
    const url = pickLink(body);
    if (!title || !url) continue;
    const published =
      pickTag(body, "pubDate") || pickTag(body, "published") || pickTag(body, "updated") || pickTag(body, "dc:date");
    const summary = clipText(pickTag(body, "description") || pickTag(body, "summary") || pickTag(body, "content"), 500);
    items.push({ title, url, publishedAt: toIso(published), summary });
  }
  return items;
}

export function hashUrl(url: string): string {
  let hash = 5381;
  for (let index = 0; index < url.length; index += 1) {
    hash = ((hash << 5) + hash) ^ url.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
}
