import { allowedEmbedHosts } from "../../config";
import { ContentType, MediaSource, NormalizedContent, NormalizedEpisode } from "../../types";

function asObject(value: unknown): Record<string, any> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, any>
    : null;
}

function pick(obj: Record<string, any>, keys: string[]): any {
  for (const key of keys) {
    const value = obj[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

function text(value: unknown): string | undefined {
  if (typeof value === "string" || typeof value === "number") return String(value);
  return undefined;
}

function slugFrom(value: unknown): string {
  const raw = text(value) || "";
  if (!raw) return "";
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      const parts = new URL(raw).pathname.split("/").filter(Boolean);
      return parts[parts.length - 1] || raw;
    }
  } catch {}
  return raw.replace(/^\/+|\/+$/g, "");
}

export function unwrapPayload(payload: unknown): unknown {
  let current = payload;
  for (let i = 0; i < 4; i++) {
    const obj = asObject(current);
    if (!obj) break;
    const next = pick(obj, ["data", "result", "response"]);
    if (next === undefined || next === current) break;
    current = next;
  }
  return current;
}

export function extractArray(payload: unknown): unknown[] {
  const unwrapped = unwrapPayload(payload);
  if (Array.isArray(unwrapped)) return unwrapped;
  const obj = asObject(unwrapped);
  if (!obj) return [];
  for (const key of ["items", "results", "anime", "donghua", "list", "content", "latest", "popular", "episodes", "chapters"]) {
    if (Array.isArray(obj[key])) return obj[key];
  }
  for (const value of Object.values(obj)) {
    if (Array.isArray(value)) return value;
  }
  return [];
}

export function normalizeEpisode(item: unknown, index: number): NormalizedEpisode | null {
  const obj = asObject(item);
  if (!obj) return null;
  const rawId = pick(obj, ["slug", "episode_slug", "id", "url", "link", "href"]);
  const id = slugFrom(rawId);
  const title = text(pick(obj, ["title", "name", "episode_title", "judul"])) || `Episode ${index + 1}`;
  if (!id && !title) return null;
  const num = Number(pick(obj, ["episode", "episode_number", "number", "ep"]));
  return {
    id: id || `episode-${index + 1}`,
    providerEpisodeId: id || `episode-${index + 1}`,
    title,
    episodeNumber: Number.isFinite(num) && num > 0 ? num : undefined,
    url: text(pick(obj, ["url", "link", "href"])),
    releaseDate: text(pick(obj, ["releaseDate", "release_date", "date"]))
  };
}

export function normalizeImageUrl(value: unknown): string | undefined {
  let raw = text(value);
  if (!raw && value && typeof value === "object") {
    const obj = asObject(value);
    if (obj) raw = text(pick(obj, ["url", "src", "image", "cover", "poster"]));
  }
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("http://")) return `https://${trimmed.slice(7)}`;
  if (trimmed.startsWith("https://")) return trimmed;
  return undefined;
}

export function normalizeContent(item: unknown, provider: string, type: ContentType, index = 0): NormalizedContent | null {
  const obj = asObject(item);
  if (!obj) return null;

  const infoObj = asObject(obj.info) || asObject(obj.metadata);
  const rawId = pick(obj, ["anime_slug", "donghua_slug", "slug", "id", "url", "link", "href", "permalink"]);
  const providerId = slugFrom(rawId);
  const title = (text(pick(obj, ["anime_title", "donghua_title", "title", "name", "judul", "post_title"])) || `Untitled ${index + 1}`).replace(/\s+/g, " ").trim();
  const episodeItems = pick(obj, ["episodes", "episode_list", "episodeList", "daftar_episode"]);
  const episodes = Array.isArray(episodeItems)
    ? episodeItems.map((ep, i) => normalizeEpisode(ep, i)).filter((ep): ep is NormalizedEpisode => Boolean(ep))
    : [];

  const genresRaw = pick(obj, ["genres", "genre", "categories"]);
  const genres = Array.isArray(genresRaw)
    ? genresRaw.map(v => typeof v === "string" ? v : text(asObject(v)?.name)).filter((v): v is string => Boolean(v))
    : typeof genresRaw === "string" ? genresRaw.split(",").map(v => v.trim()).filter(Boolean) : [];

  const cover = normalizeImageUrl(pick(obj, ["poster", "cover", "image", "thumbnail", "img", "thumb", "cover_url", "poster_url", "banner"]));
  const status = text(pick(obj, ["status", "anime_status", "release_status"])) || (infoObj ? text(pick(infoObj, ["status", "release_status"])) : undefined);

  return {
    id: `${provider}:${providerId || index}`,
    provider,
    providerId: providerId || String(index),
    type,
    title,
    cover,
    synopsis: text(pick(obj, ["synopsis", "description", "desc", "sinopsis"])),
    status,
    genres,
    episodes,
    raw: obj
  };
}

export function normalizeContentList(payload: unknown, provider: string, type: ContentType): NormalizedContent[] {
  return extractArray(payload)
    .map((item, index) => normalizeContent(item, provider, type, index))
    .filter((item): item is NormalizedContent => Boolean(item));
}

function hostAllowed(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return allowedEmbedHosts.some(allowed => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

function classifyUrl(url: string, hint: string): MediaSource["type"] {
  const lower = `${url} ${hint}`.toLowerCase();
  if (url.startsWith("/") && !url.startsWith("//")) return "api_endpoint";
  if (/\.m3u8(?:$|\?)/i.test(url) || lower.includes("hls")) return "hls";
  if (/\.(mp4|m4v)(?:$|\?)/i.test(url) || lower.includes("direct mp4")) return "mp4";
  if (lower.includes("iframe") || lower.includes("embed")) return "iframe";
  return "external_page";
}

export function extractMediaSources(payload: unknown): MediaSource[] {
  const found = new Map<string, MediaSource>();
  const visited = new Set<unknown>();

  const walk = (value: unknown, hint = "", depth = 0) => {
    if (depth > 8 || value === null || value === undefined || visited.has(value)) return;
    if (typeof value === "object") visited.add(value);

    if (Array.isArray(value)) {
      value.forEach((entry, i) => walk(entry, `${hint} ${i}`, depth + 1));
      return;
    }

    const obj = asObject(value);
    if (!obj) return;

    const urlValue = pick(obj, ["url", "src", "file", "link", "embed", "iframe", "stream_url", "video_url"]);
    const url = text(urlValue);
    if (url && (url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/"))) {
      const objectHint = `${hint} ${Object.keys(obj).join(" ")}`;
      const type = classifyUrl(url, objectHint);
      const serverName = text(pick(obj, ["server", "server_name", "name", "label", "title"])) || `Server ${found.size + 1}`;
      const quality = text(pick(obj, ["quality", "resolution", "label_quality"]));
      const allowed = type !== "iframe" || hostAllowed(url);
      const playable = (type === "mp4" || type === "hls") && url.startsWith("https://")
        || type === "iframe" && allowed && url.startsWith("https://");
      const key = `${type}:${url}`;
      found.set(key, {
        id: key,
        serverName,
        type,
        url,
        quality,
        allowed,
        playable
      });
    }

    for (const [key, child] of Object.entries(obj)) {
      if (typeof child === "string" && /^(https?:\/\/|\/)/i.test(child)) {
        const type = classifyUrl(child, `${hint} ${key}`);
        if (/\.(jpg|jpeg|png|webp|gif)(?:$|\?)/i.test(child)) continue;
        const allowed = type !== "iframe" || hostAllowed(child);
        const playable = (type === "mp4" || type === "hls") && child.startsWith("https://")
          || type === "iframe" && allowed && child.startsWith("https://");
        const k = `${type}:${child}`;
        found.set(k, {
          id: k,
          serverName: key,
          type,
          url: child,
          allowed,
          playable
        });
      } else if (child && typeof child === "object") {
        walk(child, `${hint} ${key}`, depth + 1);
      }
    }
  };

  walk(unwrapPayload(payload));
  return [...found.values()];
}

export function normalizeDetail(payload: unknown, provider: string, type: ContentType, fallbackSlug?: string): NormalizedContent {
  const unwrapped = unwrapPayload(payload);
  const obj = asObject(unwrapped) || {};
  const nested = !obj.title ? asObject(pick(obj, ["anime", "donghua", "detail", "info"])) : null;
  const candidate = nested || obj;
  const normalized = normalizeContent(candidate, provider, type) || {
    id: `${provider}:${fallbackSlug || "unknown"}`,
    provider,
    providerId: fallbackSlug || "unknown",
    type,
    title: "Unknown content",
    genres: [],
    episodes: []
  };

  if (fallbackSlug && (!normalized.providerId || normalized.providerId === "0")) {
    normalized.providerId = fallbackSlug;
    normalized.id = `${provider}:${fallbackSlug}`;
  }

  if (normalized.episodes.length === 0) {
    const episodes = extractArray(candidate).map((ep, i) => normalizeEpisode(ep, i)).filter((ep): ep is NormalizedEpisode => Boolean(ep));
    normalized.episodes = episodes;
  }
  return normalized;
}

export function normalizeEpisodePayload(payload: unknown) {
  const unwrapped = unwrapPayload(payload);
  const obj = asObject(unwrapped) || {};
  const sources = extractMediaSources(unwrapped);
  return {
    title: text(pick(obj, ["title", "name", "episode_title"])) || "Episode",
    previousEpisode: slugFrom(pick(obj, ["previous", "prev", "previous_episode", "prev_episode"])) || undefined,
    nextEpisode: slugFrom(pick(obj, ["next", "next_episode"])) || undefined,
    sources,
    raw: unwrapped
  };
}
