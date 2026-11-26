import { AnimekompiAdapter } from "./animekompi.adapter";
import { DonghubAdapter } from "./donghub.adapter";
import { PlaceholderProvider } from "../placeholder";

export const animekompi = new AnimekompiAdapter();
export const donghub = new DonghubAdapter();
export const mangaProvider = new PlaceholderProvider("manga", "manga");
export const manhwaProvider = new PlaceholderProvider("manhwa", "manhwa");
export const manhuaProvider = new PlaceholderProvider("manhua", "manhua");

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
