import { config } from "../../config";
import { ComicContentType } from "../../types";
import { sankaClient } from "./client";
import { extractArray, normalizeContent, normalizeDetail, normalizeImageUrl, unwrapPayload } from "./normalize";
import { ContentProvider } from "./provider.types";

const imageHosts = new Set(config.SANKA_COMIC_IMAGE_HOSTS.split(",").map(host => host.trim().toLowerCase()).filter(Boolean));
export const comicEnabled = imageHosts.size > 0;

function unavailable(message: string, statusCode = 501): never {
  throw Object.assign(new Error(message), { statusCode });
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function comicType(value: unknown) {
  const item = object(value);
  const type = item.type ?? item.comic_type ?? item.comicType ?? item.category;
  return typeof type === "string" ? type.trim().toLowerCase() : undefined;
}

export class SankaComicAdapter implements ContentProvider {
  readonly id: string;

  constructor(readonly contentType: ComicContentType) {
    this.id = `sanka-${contentType}`;
  }

  home() {
    return this.latest();
  }

  async latest(page = 1) {
    if (!comicEnabled) return [];
    const payload = await sankaClient.get(`/comic/type/${this.contentType}`, { page });
    return this.list(payload, true);
  }

  async popular(page = 1) {
    if (!comicEnabled) return [];
    return this.list(await sankaClient.get("/comic/populer", { page }));
  }

  async search(query: string, page = 1) {
    if (!comicEnabled) return [];
    return this.list(await sankaClient.get("/comic/search", { q: query, page }));
  }

  private list(payload: unknown, categoryScoped = false) {
    return extractArray(payload).flatMap(item => {
      const type = comicType(item);
      if (type !== this.contentType && (type || !categoryScoped)) return [];
      const content = normalizeContent(item, this.id, this.contentType);
      return content ? [content] : [];
    });
  }

  async detail(slug: string) {
    if (!comicEnabled) unavailable("Provider komik belum terhubung.");
    const payload = unwrapPayload(await sankaClient.get(`/comic/comic/${encodeURIComponent(slug)}`));
    const root = object(payload);
    const comic = object(root.comic ?? root.detail);
    const content = { ...root, ...comic };
    if (comicType(content) !== this.contentType) unavailable("Judul tidak ditemukan pada kategori ini.", 404);
    return normalizeDetail(content, this.id, this.contentType, slug);
  }

  async chapter(slug: string, chapterSlug: string) {
    const content = await this.detail(slug);
    const chapterIndex = content.episodes.findIndex(chapter => chapter.providerEpisodeId === chapterSlug);
    if (chapterIndex < 0) unavailable("Chapter tidak ditemukan pada judul ini.", 404);
    const payload = unwrapPayload(await sankaClient.get(`/comic/chapter/${encodeURIComponent(chapterSlug)}`, {}, 30));
    const root = object(payload);
    const images = Array.isArray(payload) ? payload : root.images ?? root.pages;
    const pages = Array.isArray(images) ? images.slice(0, 500).map(image => {
      const url = normalizeImageUrl(image);
      if (!url) return null;
      const parsed = new URL(url);
      return !parsed.port && imageHosts.has(parsed.hostname) ? url : null;
    }) : [];
    if (!pages.some(Boolean)) unavailable("Chapter tidak memiliki gambar dari host yang diizinkan.");
    return { content, chapter: content.episodes[chapterIndex], pages };
  }

  async episode() { unavailable("Gunakan endpoint chapter untuk membaca komik."); }
  async schedule() { unavailable("Jadwal komik tidak didukung."); }
}
