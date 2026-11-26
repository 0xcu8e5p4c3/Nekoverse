import { ContentProvider } from "./provider.types";
import { sankaClient } from "./client";
import { normalizeContentList, normalizeDetail, normalizeEpisodePayload, unwrapPayload } from "./normalize";
import { NormalizedContent } from "../../types";

const P = "/anime/animekompi";

export class AnimekompiAdapter implements ContentProvider {
  readonly id = "animekompi";
  readonly contentType = "anime" as const;

  async home() {
    const payload = await sankaClient.get(`${P}/home`);
    const unwrapped = unwrapPayload(payload) as Record<string, unknown> | null;
    if (unwrapped && typeof unwrapped === "object" && !Array.isArray(unwrapped)) {
      const merged = new Map<string, NormalizedContent>();
      for (const key of ["featured", "ongoing", "popularWeekly", "trendingToday", "completed", "movies"]) {
        if (Array.isArray(unwrapped[key])) {
          for (const item of normalizeContentList(unwrapped[key], this.id, this.contentType)) {
            if (!merged.has(item.providerId)) merged.set(item.providerId, item);
          }
        }
      }
      if (merged.size > 0) return [...merged.values()];
    }
    return normalizeContentList(payload, this.id, this.contentType);
  }

  async latest(page = 1) {
    return normalizeContentList(await sankaClient.get(`${P}/terbaru`, { page }), this.id, this.contentType);
  }

  async schedule() {
    return sankaClient.get(`${P}/schedule`);
  }

  async search(query: string, page = 1) {
    return normalizeContentList(await sankaClient.get(`${P}/search`, { q: query, page }), this.id, this.contentType);
  }

  async genres() {
    return sankaClient.get(`${P}/genres`);
  }

  async filterOptions() {
    return sankaClient.get(`${P}/filterlist`);
  }

  async filter(params: Record<string, string | string[]>) {
    return sankaClient.get(`${P}/filter`, params);
  }

  async detail(slug: string) {
    return normalizeDetail(await sankaClient.get(`${P}/detail/${encodeURIComponent(slug)}`), this.id, this.contentType, slug);
  }

  async episode(slug: string) {
    return normalizeEpisodePayload(await sankaClient.get(`${P}/episode/${encodeURIComponent(slug)}`, {}, 15));
  }

  async mirrors(slug: string) {
    return sankaClient.get(`${P}/episode/${encodeURIComponent(slug)}/mirrors`, {}, 15);
  }
}
