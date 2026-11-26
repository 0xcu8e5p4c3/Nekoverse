import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { chapterLink, detailLink } from "../comic-links";
import ComicReader from "../components/ComicReader";
import type { ComicContentType, Content, Episode } from "../types";

export default function Read() {
  const { type = "", slug = "", chapter = "" } = useParams();
  const [params] = useSearchParams();
  const provider = params.get("provider") ?? undefined;
  const query = useQuery({
    queryKey: ["comic-chapter", type, slug, chapter, provider],
    queryFn: () => api.comicChapter(type as ComicContentType, slug, chapter, provider),
    retry: false
  });

  if (query.isPending) return <div className="page">Memuat chapter...</div>;
  if (query.error) return <div className="page">
    <p role="alert">{query.error.message}</p>
    <button className="secondary-button" onClick={() => query.refetch()}>Coba lagi</button>
  </div>;

  const { content, pages, readingProvider, sourcePage, chapter: selected } = query.data;
  if (!pages.length && sourcePage) {
    return <div className="page">
      <h1>{selected.title}</h1>
      <p>Halaman chapter tersedia di situs sumber.</p>
      <a className="secondary-button" href={sourcePage} target="_blank" rel="noopener noreferrer">Buka situs sumber</a>
    </div>;
  }
  return <Chapter key={`${type}:${slug}:${chapter}:${provider}:${readingProvider}`} content={content} selected={selected} pages={pages} readingProvider={readingProvider} sourcePage={sourcePage} initialPage={Number(params.get("page"))} />;
}

function Chapter({ content, selected, pages, readingProvider, sourcePage, initialPage }: {
  content: Content;
  selected: Episode;
  pages: Array<string | null>;
  initialPage: number;
  readingProvider: string;
  sourcePage?: string;
}) {
  const navigate = useNavigate();
  const start = Number.isInteger(initialPage) && initialPage > 0 ? Math.min(initialPage, pages.length) : 1;
  const [page, setPage] = useState(start);
  const chapters = content.episodes;
  const index = chapters.findIndex(chapter => chapter.id === selected.id);
  const firstNumber = chapters[0]?.episodeNumber;
  const lastNumber = chapters[chapters.length - 1]?.episodeNumber;
  const descending = firstNumber !== undefined && lastNumber !== undefined && firstNumber > lastNumber;
  const previous = chapters[index + (descending ? 1 : -1)];
  const next = chapters[index + (descending ? -1 : 1)];
  const go = (chapter: Episode) => navigate(chapterLink(content.type, content.providerId, chapter.providerEpisodeId, content.provider));
  const updatePage = useCallback((value: number) => setPage(value), []);

  useEffect(() => {
    if (page === start) return;
    const timeout = window.setTimeout(() => {
      void api.saveReadProgress({
        provider: content.provider,
        contentId: content.providerId,
        chapterId: selected.providerEpisodeId,
        contentTitle: content.title,
        chapterTitle: selected.title,
        coverUrl: content.cover,
        pageNumber: page
      }).catch(() => undefined);
    }, 700);
    return () => window.clearTimeout(timeout);
  }, [content, page, selected, start]);

  return <div className="page reader-page">
    <Link to={detailLink(content.type, content.providerId, content.provider)}>{content.title}</Link>
    {readingProvider !== content.provider && <p role="status">Membaca dari sumber cadangan: {readingProvider}</p>}
    {sourcePage && <a className="secondary-button" href={sourcePage} target="_blank" rel="noopener noreferrer">Buka situs sumber</a>}
    <label>Chapter <select value={selected.id} onChange={event => {
      const target = chapters.find(chapter => chapter.id === event.target.value);
      if (target) go(target);
    }}>
      {chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
    </select></label>
    <ComicReader images={pages} chapterTitle={selected.title} currentPage={page} initialPage={start}
      onPageChange={updatePage} onPrevChapter={previous && (() => go(previous))} onNextChapter={next && (() => go(next))} />
  </div>;
}
