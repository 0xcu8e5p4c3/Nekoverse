import { LRUCache } from "lru-cache";
import { komikuChapterMediaHost, resolveSourcePage, safeHttpsUrl } from "../../media/source-page";
import { config } from "../../config";
import { ComicContentType, NormalizedContent, NormalizedEpisode } from "../../types";
import { sankaClient } from "./client";
import { ComicSource, comicSources } from "./comic.sources";
import { normalizeContent, normalizeDetail, normalizeImageUrl, unwrapPayload } from "./normalize";
import { ContentProvider } from "./provider.types";

const imageHosts = new Set(config.SANKA_COMIC_IMAGE_HOSTS.split(",").map(host => host.trim().toLowerCase()).filter(Boolean));
const verifiedComicCards = new LRUCache<string, NormalizedContent>({ max: 1500, ttl: 6 * 60 * 60 * 1000 });
const detailBackup = new LRUCache<string, NormalizedContent>({ max: 300, ttl: 6 * 60 * 60 * 1000 });

function unavailable(message: string, statusCode = 501): never {
  throw Object.assign(new Error(message), { statusCode });
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function comicType(value: unknown) {
  const item = object(value);
  const types = [item.comic_type, item.comicType, item.type, item.format, item.country, item.category, object(item.metadata).type];
  for (const value of types) {
    if (typeof value !== "string") continue;
    switch (value.trim().toLowerCase()) {
      case "jp": case "manga": return "manga";
      case "kr": case "manhwa": return "manhwa";
      case "cn": case "manhua": return "manhua";
    }
  }
  return undefined;
}

function readList(payload: unknown, keys: string[]): unknown[] {
  const unwrapped = unwrapPayload(payload);
  if (Array.isArray(unwrapped)) return unwrapped;
  const root = object(unwrapped);
  for (const key of keys) if (Array.isArray(root[key])) return root[key] as unknown[];
  throw new Error("Format daftar komik belum dikenali.");
}

function readPages(payload: unknown, source: ComicSource) {
  const data = unwrapPayload(payload);
  const root = object(data);
  const pages = Array.isArray(data) ? data : root.images ?? root.pages ?? root.image_urls ?? object(root.chapter).images;
  return (Array.isArray(pages) ? pages.slice(0, 500) : []).map(image => {
    const url = normalizeImageUrl(image);
    if (!url) return null;
    const parsed = new URL(url);
    if (source.id === "comic" && parsed.hostname === "komiku.org" && parsed.pathname.startsWith("/asset/img/")) return null;
    const knownReader = source.id === "softkomik" && parsed.hostname === "psy1.komik.im"
      && /^\/(?:memberUploads|uploads)\//.test(parsed.pathname);
    return !parsed.port && (imageHosts.has(parsed.hostname) || knownReader) ? url : null;
  });
}

function normalizedTitle(title: string) {
  return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function chapterNumber(chapter: NormalizedEpisode) {
  if (chapter.episodeNumber !== undefined) return chapter.episodeNumber;
  const match = /^(?:chapter|ch\.?|bab)\s+(\d+(?:\.\d+)?)\s*$/i.exec(chapter.title.trim());
  return match ? Number(match[1]) : undefined;
}

const latestSources = [
  ...comicSources.filter(source => source.id === "softkomik"),
  ...comicSources.filter(source => source.id !== "softkomik")
];
const listFields = ["comics", "manga", "items", "results", "list", "comicsList", "latest", "popular"];
export const comicProviderId = (type: ComicContentType, source: ComicSource) =>
  source.id === "comic" ? `sanka-${type}` : `sanka-${source.id}-${type}`;

export class SankaComicAdapter implements ContentProvider {
  readonly id: string;

  constructor(readonly contentType: ComicContentType) {
    this.id = comicProviderId(contentType, comicSources[0]);
  }

  home() { return this.latest(); }

  latest(page = 1) {
    return this.withBackup(source => source.latest?.(this.contentType, page), true, latestSources);
  }

  popular(page = 1) {
    return this.withBackup(source => source.popular?.(page));
  }

  search(query: string, page = 1) {
    return this.withBackup(source => source.search(query, page));
  }

  private async withBackup(request: (source: ComicSource) => ReturnType<ComicSource["search"]> | undefined, scoped = false, sources = comicSources) {
    const deadline = Date.now() + 15_000;
    let hadResponse = false;
    let failure: unknown;
    for (const source of sources) {
      if (Date.now() >= deadline) break;
      const spec = request(source);
      if (!spec) continue;
      try {
        const items = await this.list(source, spec, scoped && source.scopedLatest);
        hadResponse = true;
        if (items.length > 0) return items;
      } catch (error) {
        failure ??= error;
      }
    }
    if (!hadResponse && failure) throw failure;
    return [];
  }

  private async list(source: ComicSource, [path, params]: ReturnType<ComicSource["search"]>, categoryScoped = false) {
    return readList(await sankaClient.get(path, params), listFields).flatMap(item => {
      const type = comicType(item);
      if (type !== this.contentType && (type || !categoryScoped)) return [];
      const content = normalizeContent(item, comicProviderId(this.contentType, source), this.contentType);
      if (!content) return [];
      verifiedComicCards.set(`${content.provider}:${content.providerId}`, content);
      return [content];
    });
  }

  private resolveSource(provider: string) {
    const source = comicSources.find(candidate => comicProviderId(this.contentType, candidate) === provider);
    if (!source) unavailable("Provider tidak tersedia untuk kategori ini.", 404);
    return source;
  }

  detail(slug: string, provider = this.id) {
    return this.getDetail(this.resolveSource(provider), slug);
  }

  private async getDetail(source: ComicSource, slug: string): Promise<NormalizedContent> {
    const key = `${this.contentType}:${source.id}:${slug}`;
    try {
      const detail = await this.fetchDetail(source, slug);
      detailBackup.set(key, detail);
      return detail;
    } catch (error) {
      const cached = detailBackup.get(key);
      if (cached && (!(error instanceof Error) || !("statusCode" in error))) return cached;
      throw error;
    }
  }

  private async fetchDetail(source: ComicSource, slug: string) {
    const [path, params] = source.detail(slug);
    const root = object(unwrapPayload(await sankaClient.get(path, params)));
    const comic = object(root.comic ?? root.manga ?? root.detail);
    const content = { ...root, ...comic };
    const type = comicType(content);
    const provider = comicProviderId(this.contentType, source);
    let cached = verifiedComicCards.get(`${provider}:${slug}`);
    if (!cached && !type && source.scopedLatest && source.latest) {
      try {
        const items = await this.list(source, source.latest(this.contentType, 1), true);
        cached = items.find(item => item.providerId === slug);
      } catch {
        // Missing type information still results in the explicit category error.
      }
    }
    if (type !== this.contentType && (type || !cached)) unavailable("Judul tidak ditemukan pada kategori ini.", 404);
    if (cached) {
      content.title ??= cached.title;
      content.cover ??= cached.cover;
    }
    if (source.id === "comic" && Array.isArray(content.chapters)) {
      content.chapters = content.chapters.map(item => {
        const chapter = object(item);
        const link = chapter.link;
        return typeof link === "string" && /^\/[\w.-]+-chapter-[\w.-]+\/$/.test(link)
          ? { ...chapter, url: `https://komiku.org${link}` } : chapter;
      });
    }
    const chapters = source.chapters?.(slug);
    if (chapters) {
      try {
        content.chapters = readList(await sankaClient.get(...chapters), ["chapters", "items", "list"]);
      } catch (error) {
        if (!Array.isArray(content.chapters)) throw error;
      }
    }
    return normalizeDetail(content, comicProviderId(this.contentType, source), this.contentType, slug);
  }

  async chapter(slug: string, chapterSlug: string, provider = this.id) {
    const source = this.resolveSource(provider);
    const content = await this.getDetail(source, slug);
    const chapter = content.episodes.find(item => item.providerEpisodeId === chapterSlug);
    if (!chapter) unavailable("Chapter tidak ditemukan pada judul ini.", 404);
    let originalPages: Array<string | null> = [];
    let sourcePage: string | undefined;
    let primaryError: unknown;
    try {
      ({ pages: originalPages, sourcePage } = await this.getPages(source, slug, chapter));
      if (originalPages.length && originalPages.every(Boolean)) return { content, chapter, pages: originalPages, readingProvider: provider, sourcePage };
    } catch (error) {
      primaryError = error;
    }
    const backup = await this.backupChapter(source, content, chapter);
    if (backup) return { content, chapter, ...backup };
    if (originalPages.some(Boolean)) return { content, chapter, pages: originalPages, readingProvider: provider, sourcePage };
    if (sourcePage) return { content, chapter, pages: [], readingProvider: provider, sourcePage };
    if (primaryError) throw primaryError;
    unavailable("Chapter tidak memiliki gambar dari host yang diizinkan.");
  }

  private async getPages(source: ComicSource, slug: string, chapter: NormalizedEpisode) {
    const spec = source.chapter?.(slug, chapter);
    const detailLink = chapter.url ? safeHttpsUrl(chapter.url)?.href : undefined;
    let payload: unknown;
    if (spec) {
      try {
        payload = await sankaClient.get(spec[0], spec[1], 30);
      } catch (error) {
        if (!detailLink) throw error;
      }
    }
    const directPages = readPages(payload, source);
    if (directPages.length && directPages.every(Boolean)) return { pages: directPages };

    const data = unwrapPayload(payload);
    const root = object(data);
    const nested = object(root.chapter);
    const link = [data, root.chapter_url, root.source_url, root.page_url, root.url, root.link,
      nested.chapter_url, nested.source_url, nested.url, detailLink]
      .map(value => typeof value === "string" ? safeHttpsUrl(value)?.href : undefined)
      .find(Boolean);
    if (!link) return { pages: directPages };
    const komikuPage = source.id === "comic" && new URL(link).hostname === "komiku.org";
    const scraped = (await resolveSourcePage(link, "comic")).filter(url => {
      const image = new URL(url);
      return imageHosts.has(image.hostname) || (komikuPage && image.hostname === komikuChapterMediaHost);
    });
    const directCount = directPages.filter(Boolean).length;
    const useScraped = scraped.length > directCount && (directCount === 0 || scraped.length >= directPages.length);
    return { pages: useScraped ? scraped : directPages, sourcePage: link };
  }

  private async backupChapter(original: ComicSource, content: NormalizedContent, chapter: NormalizedEpisode) {
    const number = chapterNumber(chapter);
    const title = normalizedTitle(content.title);
    if (number === undefined || !title) return undefined;
    const deadline = Date.now() + 15_000;
    for (const source of comicSources) {
      if (Date.now() >= deadline) break;
      if (source === original || !source.chapter) continue;
      try {
        const candidates = (await this.list(source, source.search(content.title.slice(0, 100), 1)))
          .filter(candidate => normalizedTitle(candidate.title) === title);
        if (candidates.length !== 1) continue;
        const candidate = candidates[0];
        const detail = await this.getDetail(source, candidate.providerId);
        if (normalizedTitle(detail.title) !== title) continue;
        const matches = detail.episodes.filter(item => chapterNumber(item) === number);
        if (matches.length !== 1) continue;
        const { pages } = await this.getPages(source, candidate.providerId, matches[0]);
        if (pages.length && pages.every(Boolean)) return { pages, readingProvider: candidate.provider };
      } catch {
        // Individual provider failures remain available in Sanka request diagnostics.
      }
    }
    return undefined;
  }

  async episode() { unavailable("Gunakan endpoint chapter untuk membaca komik."); }
  async schedule() { unavailable("Jadwal komik tidak didukung."); }
}
