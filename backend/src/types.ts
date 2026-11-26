export type VideoContentType = "anime" | "donghua";
export type ComicContentType = "manga" | "manhwa" | "manhua";
export type ContentType = VideoContentType | ComicContentType;

export interface NormalizedContent {
  id: string;
  provider: string;
  providerId: string;
  type: ContentType;
  title: string;
  cover?: string;
  coverAlternatives?: string[];
  sourceUrl?: string;
  synopsis?: string;
  status?: string;
  genres: string[];
  episodes: NormalizedEpisode[];
  raw?: unknown;
}

export interface NormalizedEpisode {
  id: string;
  providerEpisodeId: string;
  title: string;
  episodeNumber?: number;
  url?: string;
  releaseDate?: string;
}

export type MediaType = "mp4" | "hls" | "iframe" | "api_endpoint" | "external_page" | "download";

export interface MediaSource {
  id: string;
  serverName: string;
  type: MediaType;
  url: string;
  quality?: string;
  allowed: boolean;
  playable: boolean;
}

export interface TelegramUser {
  telegramId: number;
  dbId?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  languageCode?: string;
}
