import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import ComicReader from "../components/ComicReader";
import type { ComicContentType, Content, Episode } from "../types";

function chapterPath(content: Content, chapter: string) {
  return `/read/${content.type}/${encodeURIComponent(content.providerId)}/${encodeURIComponent(chapter)}`;
}

export default function Read() {
  const { type = "", slug = "", chapter = "" } = useParams();
  const [params] = useSearchParams();
  const query = useQuery({
    queryKey: ["comic-chapter", type, slug, chapter],
    queryFn: () => api.comicChapter(type as ComicContentType, slug, chapter),
    retry: false
  });

  if (query.isPending) return <div className="page">Memuat chapter...</div>;
  if (query.error) return <div className="page">
    <p role="alert">{query.error.message}</p>
    <button className="secondary-button" onClick={() => query.refetch()}>Coba lagi</button>
  </div>;

  const { content, pages, chapter: selected } = query.data;
  return <Chapter key={`${type}:${slug}:${chapter}`} content={content} selected={selected} pages={pages} initialPage={Number(params.get("page"))} />;
}

function Chapter({ content, selected, pages, initialPage }: {
  content: Content;
  selected: Episode;
  pages: Array<string | null>;
  initialPage: number;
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
  const go = (chapter: Episode) => navigate(chapterPath(content, chapter.providerEpisodeId));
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
    <Link to={`/content/${content.type}/${encodeURIComponent(content.providerId)}`}>{content.title}</Link>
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
