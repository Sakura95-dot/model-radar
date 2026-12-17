const HOSTS = [
  "openrouter.ai",
  "models.dev",
  "openai.com",
  "claude.com",
  "deepmind.google",
  "blog.google",
  "huggingface.co",
  "github.com",
  "githubusercontent.com",
  "x.ai",
  "spacexsi.com",
];

export function safeHttpUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (url.username || url.password) return "";
    return url.toString();
  } catch {
    return "";
  }
}

export function hostAllowed(host: string): boolean {
  const name = host.toLowerCase();
  return HOSTS.some((item) => name === item || name.endsWith(`.${item}`));
}

export function openRouterUrl(id: string): string {
  if (!/^[\w.~+:@/-]+$/.test(id) || id.includes("..") || id.startsWith("/")) {
    return "https://openrouter.ai/models";
  }
  const path = id
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/");
  return path ? `https://openrouter.ai/${path}` : "https://openrouter.ai/models";
}

export function modelsDevUrl(provider: string, id: string): string {
  if (!provider || !id || provider.includes("..") || id.includes("..")) return "https://models.dev/";
  if (/[^\w.~+-]/.test(provider) || /[^\w.~+:@/-]/.test(id)) return "https://models.dev/";
  const path = `${provider}/${id}`
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `https://models.dev/models/${path}`;
}
