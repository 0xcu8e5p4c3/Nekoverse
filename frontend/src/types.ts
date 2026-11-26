export type VideoContentType = "anime" | "donghua";
export type ComicContentType = "manga" | "manhwa" | "manhua";
export type ContentType = VideoContentType | ComicContentType;

export interface Episode {
  id: string;
  providerEpisodeId: string;
  title: string;
  episodeNumber?: number;
  url?: string;
}

export interface Content {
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
  episodes: Episode[];
}

export interface MediaSource {
  id: string;
  serverName: string;
  type: "mp4" | "hls" | "iframe" | "api_endpoint" | "external_page" | "download";
  url: string;
  quality?: string;
  allowed: boolean;
  playable: boolean;
}
