import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { api } from "../api";
import { chapterLink } from "../comic-links";
import SmartImage from "../components/SmartImage";
import type { ContentType } from "../types";

export default function Detail() {
  const { type = "anime", slug = "" } = useParams();
  const [params] = useSearchParams();
  const provider = params.get("provider") ?? undefined;
  const contentType = type as ContentType;
  const comic = ["manga", "manhwa", "manhua"].includes(type);
  const query = useQuery({ queryKey: ["detail", contentType, slug, provider], queryFn: () => api.detail(contentType, slug, provider) });
  const content = query.data?.content;
  const [bookmarkMsg, setBookmarkMsg] = useState("");

  const saveBookmark = async () => {
    if (!content) return;
    setBookmarkMsg("");
    try {
      await api.addBookmark({
        contentType: content.type, provider: content.provider, contentId: content.providerId,
        title: content.title, coverUrl: content.cover
      });
      setBookmarkMsg("✓ Ditambahkan ke Library.");
    } catch (e: any) {
      setBookmarkMsg(e.message || "Gagal menambahkan bookmark.");
    }
  };

  if (query.isLoading) return <div className="page">Memuat detail...</div>;
  if (query.error || !content) return (
    <div className="page">
      <div className="notice">
        <p className="error-text" style={{ marginTop: 0 }}>{query.error?.message || "Konten tidak ditemukan."}</p>
        <button className="secondary-button" onClick={() => query.refetch()}>Coba lagi</button>
      </div>
    </div>
  );

  return <div className="page">
    <div className="detail-top">
      <div className="detail-poster"><SmartImage src={content.cover} alternatives={content.coverAlternatives} alt={content.title} showRetry /></div>
      <div className="detail-info">
        <div className="eyebrow">{content.type} · {content.provider}</div>
        <h1>{content.title}</h1>
        <p className="muted">{content.status || "Status tidak tersedia"}</p>
        <button className="secondary-button" onClick={saveBookmark}>＋ Library</button>
        {bookmarkMsg && <p className="muted small" style={{ marginTop: 8 }}>{bookmarkMsg}</p>}
      </div>
    </div>
    <section className="section">
      <h2>Synopsis</h2>
      <p className="description">{content.synopsis || "Sinopsis belum tersedia dari provider."}</p>
      <div className="chips">{content.genres.map(g => <span key={g}>{g}</span>)}</div>
    </section>
    <section className="section">
      <div className="section-heading"><h2>{comic ? "Chapter" : "Episode"}</h2><span>{content.episodes.length}</span></div>
      {content.episodes.length === 0 && <p className="muted">Daftar {comic ? "chapter" : "episode"} belum tersedia.</p>}
      <div className="episode-list">
        {content.episodes.map((episode, i) => <Link key={episode.id} to={comic ? chapterLink(content.type, content.providerId, episode.providerEpisodeId, content.provider) : `/watch/${content.type}/${encodeURIComponent(episode.providerEpisodeId)}?content=${encodeURIComponent(content.providerId)}&title=${encodeURIComponent(content.title)}` } className="episode-row">
          <span className="episode-number">{episode.episodeNumber || i + 1}</span>
          <span>{episode.title}</span>
          <span className="episode-arrow">›</span>
        </Link>)}
      </div>
    </section>
  </div>;
}
