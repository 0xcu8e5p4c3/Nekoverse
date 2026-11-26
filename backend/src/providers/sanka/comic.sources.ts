import { ComicContentType, NormalizedEpisode } from "../../types";

type RequestSpec = [path: string, params?: Record<string, string | number>];
export type ComicSource = {
  id: string;
  latest?: (type: ComicContentType, page: number) => RequestSpec;
  scopedLatest?: boolean;
  popular?: (page: number) => RequestSpec;
  search: (query: string, page: number) => RequestSpec;
  detail: (slug: string) => RequestSpec;
  chapters?: (slug: string) => RequestSpec;
  chapter?: (slug: string, chapter: NormalizedEpisode) => RequestSpec | undefined;
};

const part = encodeURIComponent;
type SourceRoutes = Omit<ComicSource, "id">;

function source(id: string, routes: SourceRoutes): ComicSource {
  return { id, ...routes };
}

export const comicSources = [
  source("comic", {
    latest: (type, page) => [`/comic/type/${type}`, { page }],
    scopedLatest: true,
    popular: page => ["/comic/populer", { page }],
    search: (q, page) => ["/comic/search", { q, page }],
    detail: slug => [`/comic/comic/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/chapter/${part(chapter.providerEpisodeId)}`]
  }),
  source("softkomik", {
    latest: (type, page) => [`/comic/softkomik/type/${type}`, { page }],
    scopedLatest: true,
    search: (q, page) => ["/comic/softkomik/search", { q, page }],
    detail: slug => [`/comic/softkomik/detail/${part(slug)}`],
    chapter: (slug, chapter) => /^\d+(?:\.\d+)?$/.test(chapter.providerEpisodeId)
      ? [`/comic/softkomik/chapter/${part(slug)}/${part(chapter.providerEpisodeId)}`] : undefined
  }),
  source("bacakomik", {
    latest: (type, page) => [`/comic/bacakomik/only/${type}`, { page }],
    scopedLatest: true,
    popular: page => ["/comic/bacakomik/populer", { page }],
    search: q => [`/comic/bacakomik/search/${part(q)}`],
    detail: slug => [`/comic/bacakomik/detail/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/bacakomik/chapter/${part(chapter.providerEpisodeId)}`]
  }),
  source("westmanga", {
    latest: (type, page) => [`/comic/westmanga/${type}`, { page }],
    scopedLatest: true,
    popular: page => ["/comic/westmanga/popular", { page }],
    search: (q, page) => ["/comic/westmanga/search", { q, page }],
    detail: slug => [`/comic/westmanga/detail/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/westmanga/chapter/${part(chapter.providerEpisodeId)}`]
  }),
  source("komikindo", {
    latest: (type, page) => [`/comic/komikindo/type/${type[0].toUpperCase() + type.slice(1)}/${page}`],
    scopedLatest: true,
    popular: page => [`/comic/komikindo/populer/${page}`],
    search: (q, page) => [`/comic/komikindo/search/${part(q)}/${page}`],
    detail: slug => [`/comic/komikindo/detail/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/komikindo/chapter/${part(chapter.providerEpisodeId)}`]
  }),
  source("mangakita", {
    latest: (_, page) => ["/comic/mangakita/list", { order: "update", page }],
    search: (q, page) => [`/comic/mangakita/search/${part(q)}/${page}`],
    detail: slug => [`/comic/mangakita/detail/${part(slug)}`],
    chapter: (slug, chapter) => [`/comic/mangakita/chapter/${part(`${slug}/${chapter.providerEpisodeId}`)}`]
  }),
  source("kiryuu", {
    latest: (_, page) => ["/comic/kiryuu/latest", { page }],
    popular: page => ["/comic/kiryuu/popular", { page }],
    search: (q, page) => [`/comic/kiryuu/search/${part(q)}/${page}`],
    detail: slug => [`/comic/kiryuu/manga/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/kiryuu/chapter/${part(chapter.providerEpisodeId)}`]
  }),
  source("shinigami", {
    latest: (_, page) => ["/comic/shinigami/latest", { page }],
    popular: page => ["/comic/shinigami/popular", { page }],
    search: q => [`/comic/shinigami/search/${part(q)}`],
    detail: slug => [`/comic/shinigami/detail/${part(slug)}`],
    chapters: slug => [`/comic/shinigami/chapters/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/shinigami/read/${part(chapter.providerEpisodeId)}`]
  }),
  source("maid", {
    latest: (_, page) => ["/comic/maid/latest", { page }],
    search: (title, page) => ["/comic/maid/search", { title, page }],
    detail: slug => [`/comic/maid/manga/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/maid/chapter/${part(chapter.providerEpisodeId)}`]
  }),
  source("komikstation", {
    latest: (type, page) => ["/comic/komikstation/list", { type, page }],
    scopedLatest: true,
    popular: page => ["/comic/komikstation/popular", { page }],
    search: (q, page) => [`/comic/komikstation/search/${part(q)}/${page}`],
    detail: slug => [`/comic/komikstation/manga/${part(slug)}`],
    chapter: (_, chapter) => [`/comic/komikstation/chapter/${part(chapter.providerEpisodeId)}`]
  })
];
