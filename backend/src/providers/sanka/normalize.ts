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
  const reference = asObject(value);
  if (reference) value = pick(reference, ["slug", "episode_slug", "id", "url", "href"]);
  const raw = text(value) || "";
  if (!raw) return "";
  try {
    if (/^https?:\/\//i.test(raw) || raw.startsWith("/")) {
      const parts = new URL(raw, "https://unused.invalid").pathname.split("/").filter(Boolean);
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
  for (const key of ["items", "results", "anime", "donghua", "list", "content", "latest", "popular", "comics", "manga", "episodes", "chapters"]) {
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
  const rawId = pick(obj, ["slug", "episode_slug", "chapter_slug", "chapterSlug", "chapter_id", "chapterId", "id", "url", "link", "href"]);
  const id = slugFrom(rawId);
  const title = text(pick(obj, ["title", "name", "episode_title", "chapter_title", "chapterTitle", "chapter", "judul"])) || `Episode ${index + 1}`;
  if (!id) return null;
  const num = Number(pick(obj, ["episode", "episode_number", "num", "chapter_number", "chapterNumber", "number", "ep"]));
  return {
    id,
    providerEpisodeId: id,
    title,
    episodeNumber: Number.isFinite(num) && num > 0 ? num : undefined,
    url: text(pick(obj, ["url", "link", "href"])),
    releaseDate: text(pick(obj, ["releaseDate", "release_date", "date"]))
  };
}

export function normalizeImageUrl(value: unknown, sourceUrl?: string): string | undefined {
  const obj = asObject(value);
  const raw = (typeof value === "string" ? value : obj && text(pick(obj, ["url", "src", "image", "cover", "poster"])))?.trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw.startsWith("//") ? `https:${raw}` : raw, sourceUrl);
    if (url.protocol !== "https:" || url.username || url.password) return undefined;
    url.hash = "";
    return url.href;
  } catch {
    return undefined;
  }
}

function findCovers(obj: Record<string, unknown>, provider: string, sourceUrl?: string) {
  const fields = ["cover", "poster", "thumbnail", "image", "img", "thumb", "cover_url", "poster_url", "banner"];
  const containers = [obj, asObject(obj.images), asObject(obj.info), asObject(obj.metadata)];
  const covers = new Set<string>();
  for (const container of containers) {
    if (!container) continue;
    for (const field of fields) {
      const url = normalizeImageUrl(container[field], sourceUrl);
      if (!url) continue;
      const image = new URL(url);
      if (provider === "animekompi" && image.hostname === "v10.animekompi.sbs" && image.pathname.startsWith("/api/img/covers/")) {
        image.hostname = "v11.animekompi.sbs";
        covers.add(image.href);
      }
      covers.add(url);
    }
  }
  return [...covers];
}

export function normalizeContent(item: unknown, provider: string, type: ContentType, fallbackSlug?: string): NormalizedContent | null {
  const obj = asObject(item);
  if (!obj) return null;

  const infoObj = asObject(obj.info) || asObject(obj.metadata);
  const rawId = pick(obj, ["anime_slug", "donghua_slug", "comic_slug", "slug", "manga_id", "comic_id", "id", "url", "link", "href", "permalink"]);
  const providerId = slugFrom(rawId) || fallbackSlug;
  const title = (text(pick(obj, ["anime_title", "donghua_title", "comic_title", "manga_title", "title", "name", "judul", "post_title"])) || "").replace(/\s+/g, " ").trim();
  if (!title || !providerId) return null;
  const episodeItems = pick(obj, ["episodes", "episode_list", "episodeList", "daftar_episode", "chapters", "chapter_list", "chapterList"]);
  const episodes = Array.isArray(episodeItems)
    ? episodeItems.map((ep, i) => normalizeEpisode(ep, i)).filter((ep): ep is NormalizedEpisode => Boolean(ep))
    : [];

  const genresRaw = pick(obj, ["genres", "genre", "categories"]);
  const genres = Array.isArray(genresRaw)
    ? genresRaw.map(v => typeof v === "string" ? v : text(asObject(v)?.name)).filter((v): v is string => Boolean(v))
    : typeof genresRaw === "string" ? genresRaw.split(",").map(v => v.trim()).filter(Boolean) : [];

  const sourceUrl = normalizeImageUrl(pick(obj, ["source_url", "url", "link", "href", "permalink"]));
  const [cover, ...coverAlternatives] = findCovers(obj, provider, sourceUrl);
  const status = text(pick(obj, ["status", "anime_status", "release_status"])) || (infoObj ? text(pick(infoObj, ["status", "release_status"])) : undefined);

  return {
    id: `${provider}:${providerId}`,
    provider,
    providerId,
    type,
    title,
    cover,
    coverAlternatives,
    sourceUrl,
    synopsis: text(pick(obj, ["synopsis", "description", "desc", "sinopsis"])),
    status,
    genres,
    episodes,
    raw: obj
  };
}

export function normalizeContentList(payload: unknown, provider: string, type: ContentType): NormalizedContent[] {
  return extractArray(payload)
    .map(item => normalizeContent(item, provider, type))
    .filter((item): item is NormalizedContent => Boolean(item));
}

function classifySource(url: URL, hint: string, mime: string): MediaSource["type"] {
  if (/download|batch/i.test(hint)) return "download";
  if (mime === "video/mp4" || mime === "mp4") return "mp4";
  if (["application/vnd.apple.mpegurl", "application/x-mpegurl", "hls", "m3u8"].includes(mime)) return "hls";
  if (/iframe|embed/i.test(hint) || ["embed", "iframe"].includes(mime)) return "iframe";
  if (/\.m3u8$/i.test(url.pathname)) return "hls";
  if (/\.(mp4|m4v)$/i.test(url.pathname)) return "mp4";
  return "external_page";
}

const mediaKey = /^(?:urls?|src|file|link|embed(?:_?url)?|(?:default_?)?iframe(?:_?url)?|stream(?:ing)?(?:_?url)?|video(?:_?url)?|hls|mp4|mirror(?:_?url)?|download(?:_?url)?|(?:source|page|external|watch)_?url)$/i;
const mediaGroup = /^(?:(?:stream(?:ing)?|video|download|embed|iframe|mirror|server|source|playlist|hls|mp4)(?:s|_?links?|_?sources?|_?servers?|_?data|_?list)?|\d{3,4}p)$/i;

export function extractMediaSources(payload: unknown): MediaSource[] {
  const sources = new Map<string, MediaSource>();

  function add(value: string, hint: string, metadata: Record<string, unknown>) {
    const raw = value.trim();
    const relative = /^\/(?![\/\\])/.test(raw);
    const normalized = relative ? raw : normalizeImageUrl(raw);
    if (!normalized) return;
    const parsed = new URL(normalized, "https://unused.invalid");
    if (/\.(?:jpe?g|png|webp|gif|svg|avif)$/i.test(parsed.pathname)) return;
    const mime = (text(pick(metadata, ["mime", "mimeType", "contentType", "embedType", "type", "kind"])) ?? "").toLowerCase().split(";")[0].trim();
    const type = relative ? "api_endpoint" : classifySource(parsed, hint, mime);
    const allowed = type !== "iframe" || (!parsed.port && allowedEmbedHosts.includes(parsed.hostname));
    const id = `${type}:${normalized}`;
    if (sources.has(id)) return;
    sources.set(id, {
      id,
      type,
      url: normalized,
      serverName: text(pick(metadata, ["server", "server_name", "serverName", "name", "label"])) || `Server ${sources.size + 1}`,
      quality: text(pick(metadata, ["quality", "resolution", "label_quality"])) || hint.match(/\b\d{3,4}p\b/i)?.[0],
      allowed,
      playable: allowed && (type === "mp4" || type === "hls" || type === "iframe")
    });
  }

  function walk(value: unknown, hint: string, mediaContext: boolean, depth: number) {
    if (depth > 8 || sources.size >= 100) return;
    if (typeof value === "string") {
      if (mediaContext) add(value, hint, {});
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(entry => walk(entry, hint, mediaContext, depth + 1));
      return;
    }
    const obj = asObject(value);
    if (!obj) return;
    for (const [key, child] of Object.entries(obj)) {
      if (sources.size >= 100) break;
      const recognized = mediaKey.test(key) || mediaGroup.test(key);
      if (typeof child === "string") {
        if (recognized) add(child, `${hint} ${key}`, obj);
      } else if (recognized || mediaContext) {
        walk(child, `${hint} ${key}`, true, depth + 1);
      }
    }
  }

  walk(unwrapPayload(payload), "", false, 0);
  return [...sources.values()];
}

export function normalizeDetail(payload: unknown, provider: string, type: ContentType, fallbackSlug?: string): NormalizedContent {
  const unwrapped = unwrapPayload(payload);
  const obj = asObject(unwrapped) || {};
  const nested = !obj.title ? asObject(pick(obj, ["anime", "donghua", "detail", "info"])) : null;
  const candidate = nested || obj;
  const normalized = normalizeContent({ ...obj, ...candidate }, provider, type, fallbackSlug);
  if (!normalized) throw new Error("Invalid provider detail payload.");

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
