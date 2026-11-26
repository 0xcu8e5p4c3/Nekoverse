import { ContentType } from "../../types";
import { AnimekompiAdapter } from "./animekompi.adapter";
import { DonghubAdapter } from "./donghub.adapter";
import { comicEnabled, SankaComicAdapter } from "./comic.adapter";

export const animekompi = new AnimekompiAdapter();
export const donghub = new DonghubAdapter();
export const mangaProvider = new SankaComicAdapter("manga");
export const manhwaProvider = new SankaComicAdapter("manhwa");
export const manhuaProvider = new SankaComicAdapter("manhua");

export const comicProviders = { manga: mangaProvider, manhwa: manhwaProvider, manhua: manhuaProvider };

export const providerAvailability: Array<{ type: ContentType; provider: string; available: boolean; reason?: string }> = [
  { type: "anime", provider: animekompi.id, available: true },
  { type: "donghua", provider: donghub.id, available: true },
  ...Object.values(comicProviders).map(provider => ({
    type: provider.contentType,
    provider: provider.id,
    available: comicEnabled,
    reason: comicEnabled ? undefined : "Host gambar komik yang diizinkan belum dikonfigurasi."
  }))
];

export function getProvider(type: string) {
  switch (type) {
    case "anime": return animekompi;
    case "donghua": return donghub;
    case "manga": return mangaProvider;
    case "manhwa": return manhwaProvider;
    case "manhua": return manhuaProvider;
    default: throw new Error("Unsupported content type. Use anime, donghua, manga, manhwa, or manhua.");
  }
}
