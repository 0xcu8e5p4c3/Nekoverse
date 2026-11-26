import type { Content, ContentType, Episode, MediaSource } from "./types";

const API_BASE = import.meta.env.VITE_API_BASE || "";

function telegramInitData() {
  return window.Telegram?.WebApp.initData || "";
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");
  if (options.body) headers.set("Content-Type", "application/json");
  const initData = telegramInitData();
  if (initData) headers.set("x-telegram-init-data", initData);

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.error || `Request failed (${response.status})`);
  return json as T;
}

export const api = {
  home: (type: ContentType) => request<{ items: Content[] }>(`/api/catalog/home?type=${type}`),
  latest: (type: ContentType, page = 1) => request<{ items: Content[] }>(`/api/catalog/latest?type=${type}&page=${page}`),
  schedule: (type: ContentType) => request<{ schedule: unknown }>(`/api/catalog/schedule?type=${type}`),
  search: (type: ContentType, query: string) => request<{ items: Content[] }>(`/api/catalog/search?type=${type}&query=${encodeURIComponent(query)}`),
  detail: (type: ContentType, slug: string, provider?: string) => request<{ content: Content }>(`/api/catalog/${type}/detail/${encodeURIComponent(slug)}${provider ? `?${new URLSearchParams({ provider })}` : ""}`),
  episode: (type: ContentType, slug: string) => request<{ episode: { title: string; sources: MediaSource[]; previousEpisode?: string; nextEpisode?: string } }>(`/api/episodes/${type}/${encodeURIComponent(slug)}`),
  resolveVideo: (type: ContentType, slug: string) => request<{
    episode: { title: string; sources: MediaSource[]; previousEpisode?: string; nextEpisode?: string };
    unavailable: string[];
  }>(`/api/media/video/resolve?${new URLSearchParams({ type, slug })}`),
  mirrors: (type: ContentType, slug: string) => request<{ sources: MediaSource[] }>(`/api/episodes/${type}/${encodeURIComponent(slug)}/mirrors`),
  comicChapter: (type: ContentType, slug: string, chapter: string, provider?: string) => request<{
    content: Content; chapter: Episode; pages: Array<string | null>; readingProvider: string; sourcePage?: string;
  }>(`/api/media/comic/resolve?${new URLSearchParams({ type, slug, chapter, ...(provider ? { provider } : {}) })}`),
  popular: (type: ContentType, page = 1) => request<{ items: Content[] }>(`/api/${type}/popular?page=${page}`),
  comicStatus: () => request<{ enabled: boolean; reason: string }>("/api/comics/status"),
  providerStatus: () => request<{ providers: Array<{ type: string; provider: string; available: boolean; reason?: string }> }>("/api/catalog/provider-status"),
  auth: () => request<{ user: { telegramId: number; firstName?: string } }>("/api/auth/telegram", { method: "POST", body: JSON.stringify({}) }),
  bookmarks: () => request<{ items: any[] }>("/api/user/bookmarks"),
  addBookmark: (body: any) => request("/api/user/bookmarks", { method: "POST", body: JSON.stringify(body) }),
  deleteBookmark: (provider: string, contentId: string, contentType: ContentType) =>
    request<{ ok: boolean }>(`/api/user/bookmarks?${new URLSearchParams({ provider, contentId, contentType })}`, { method: "DELETE" }),
  history: () => request<{ watch: any[]; read: any[] }>("/api/user/history"),
  saveWatchProgress: (body: any) => request("/api/user/history/watch", { method: "POST", body: JSON.stringify(body) }),
  saveReadProgress: (body: any) => request("/api/user/history/read", { method: "POST", body: JSON.stringify(body) }),
  adminStatus: () => request<{
    admin: { telegramId: number; firstName?: string; lastName?: string; username?: string };
    server: { uptimeSeconds: number; environment: string; botConfigured: boolean; webhookConfigured: boolean; rateLimitPerMinute: number; cacheTtlSeconds: number; timestamp: string };
    supabase: { connected: boolean; counts: { users: number; bookmarks: number; watchHistory: number; readHistory: number } | null };
    providers: Array<{ type: string; provider: string; available: boolean }>;
    probeNames: string[];
    diagnostics: { summary: any[]; recent: any[] };
  }>("/api/admin/status"),
  adminProbe: (name: string) => request<{ probedAt: string; results: Array<{ name: string; ok: boolean; count?: number; ms: number; error?: string }>; diagnostics: { summary: any[]; recent: any[] } }>("/api/admin/probe", { method: "POST", body: JSON.stringify({ name }) })
};
