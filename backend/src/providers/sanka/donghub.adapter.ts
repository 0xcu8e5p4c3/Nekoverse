import { ContentProvider } from "./provider.types";
import { sankaClient } from "./client";
import { normalizeContentList, normalizeDetail, normalizeEpisodePayload } from "./normalize";

const P = "/anime/donghub";

export class DonghubAdapter implements ContentProvider {
  readonly id = "donghub";
  readonly contentType = "donghua" as const;

  async home() {
    return normalizeContentList(await sankaClient.get(`${P}/home`, { page: 1 }), this.id, this.contentType);
  }

  async latest(page = 1) {
    return normalizeContentList(await sankaClient.get(`${P}/latest`, { page }), this.id, this.contentType);
  }

  async popular(page = 1) {
    return normalizeContentList(await sankaClient.get(`${P}/popular`, { page }), this.id, this.contentType);
  }

  async schedule() {
    return sankaClient.get(`${P}/schedule`);
  }

  async search(query: string) {
    return normalizeContentList(await sankaClient.get(`${P}/search/${encodeURIComponent(query)}`), this.id, this.contentType);
  }

  async genre(slug: string) {
    return normalizeContentList(await sankaClient.get(`${P}/genre/${encodeURIComponent(slug)}`), this.id, this.contentType);
  }

  async detail(slug: string) {
    return normalizeDetail(await sankaClient.get(`${P}/detail/${encodeURIComponent(slug)}`), this.id, this.contentType, slug);
  }

  async episode(slug: string) {
    return normalizeEpisodePayload(await sankaClient.get(`${P}/episode/${encodeURIComponent(slug)}`, {}, 15));
  }
}
