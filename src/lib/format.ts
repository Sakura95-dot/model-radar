import { dictionaries, type Lang } from "./copy";

type DateParts = { y: number; month: number; day: number; hh: string; mm: string };

export function formatContext(value: number | null): string {
  if (!value) return "—";
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    const text = millions >= 10 ? String(Math.round(millions)) : (Math.round(millions * 10) / 10).toFixed(1);
    return `${text}M`;
  }
  if (value >= 1000) return `${Math.round(value / 1000)}K`;
  return String(value);
}

export function formatDate(iso: string | null, lang: Lang): string {
  const parts = dateParts(iso);
  if (!parts) return dictionaries[lang].unknownDate;
  return dateText(parts, lang);
}

export function formatDateTime(iso: string, lang: Lang): string {
  const parts = dateParts(iso);
  if (!parts) return dictionaries[lang].unknownDate;
  return `${dateText(parts, lang)} ${parts.hh}:${parts.mm} UTC`;
}

export function formatUsd(value: number | null, lang: Lang): string {
  const labels = dictionaries[lang].price;
  if (value == null || !Number.isFinite(value)) return labels.unknown;
  if (value === 0) return labels.free;
  const digits = value >= 1 ? 2 : value >= 0.1 ? 3 : 4;
  return formatGrouped(value, digits);
}

export function monthlyCost(
  inputPerMillion: number,
  outputPerMillion: number,
  inputMillions: number,
  outputMillions: number,
): number {
  return inputPerMillion * inputMillions + outputPerMillion * outputMillions;
}

export function formatMonthly(value: number, lang: Lang): string {
  if (!Number.isFinite(value)) return dictionaries[lang].price.unknown;
  const digits = Math.abs(value) >= 100 ? 0 : 2;
  return formatGrouped(value, digits);
}

function dateParts(iso: string | null): DateParts | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return {
    y: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hh: String(date.getUTCHours()).padStart(2, "0"),
    mm: String(date.getUTCMinutes()).padStart(2, "0"),
  };
}

function dateText(parts: DateParts, lang: Lang): string {
  if (lang === "zh" || lang === "ja") return `${parts.y}年${parts.month}月${parts.day}日`;
  if (lang === "ko") return `${parts.y}년 ${parts.month}월 ${parts.day}일`;
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.y}-${month}-${day}`;
}

function formatGrouped(value: number, digits: number): string {
  const sign = value < 0 ? "-" : "";
  const fixed = Math.abs(value).toFixed(digits);
  const [whole, fraction] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${sign}${grouped}${fraction ? `.${fraction}` : ""}`;
}
