import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import VideoPlayer from "../components/VideoPlayer";
import type { ContentType, MediaSource } from "../types";

export default function Watch() {
  const { type = "anime", slug = "" } = useParams();
  const [searchParams] = useSearchParams();
  const contentId = searchParams.get("content") || slug;
  const contentTitle = searchParams.get("title") || undefined;
  const contentType = type as ContentType;
  const episodeQuery = useQuery({ queryKey: ["episode", contentType, slug], queryFn: () => api.episode(contentType, slug) });
  const mirrorsQuery = useQuery({
    queryKey: ["mirrors", contentType, slug],
    queryFn: () => api.mirrors(contentType, slug),
    enabled: contentType === "anime"
  });

  const sources = useMemo(() => {
    const primary = episodeQuery.data?.episode.sources || [];
    const mirrors = mirrorsQuery.data?.sources || [];
    const unique = new Map<string, MediaSource>();
    [...primary, ...mirrors].forEach(source => unique.set(source.id, source));
    return [...unique.values()];
  }, [episodeQuery.data, mirrorsQuery.data]);

  const [selectedId, setSelectedId] = useState("");
  const selected = sources.find(s => s.id === selectedId) || sources.find(s => s.playable) || sources[0];

  const saveProgress = useCallback(async (position: number, duration: number) => {
    try {
      await api.saveWatchProgress({
        provider: contentType === "anime" ? "animekompi" : "donghub",
        contentId,
        episodeId: slug,
        contentTitle,
        episodeTitle: episodeQuery.data?.episode.title,
        positionSeconds: Math.floor(position),
        durationSeconds: Math.floor(duration)
      });
    } catch {}
  }, [contentType, contentId, contentTitle, slug, episodeQuery.data?.episode.title]);

  return <div className="page">
    <div className="eyebrow">NOW WATCHING</div>
    <h1>{episodeQuery.data?.episode.title || "Episode"}</h1>
    {episodeQuery.isLoading && <p className="muted">Mengambil streaming source...</p>}
    {episodeQuery.error && (
      <div className="notice">
        <p className="error-text" style={{ marginTop: 0 }}>{episodeQuery.error.message}</p>
        <button className="secondary-button" onClick={() => episodeQuery.refetch()}>Coba lagi</button>
      </div>
    )}
    <VideoPlayer source={selected} onProgress={saveProgress}/>
    {(episodeQuery.data?.episode.previousEpisode || episodeQuery.data?.episode.nextEpisode) && (
      <div className="episode-nav">
        {episodeQuery.data?.episode.previousEpisode ? (
          <Link
            to={`/watch/${type}/${encodeURIComponent(episodeQuery.data.episode.previousEpisode)}?content=${encodeURIComponent(contentId)}&title=${encodeURIComponent(contentTitle || "")}`}
            className="secondary-button"
          >
            ← Sebelumnya
          </Link>
        ) : <span />}
        {episodeQuery.data?.episode.nextEpisode && (
          <Link
            to={`/watch/${type}/${encodeURIComponent(episodeQuery.data.episode.nextEpisode)}?content=${encodeURIComponent(contentId)}&title=${encodeURIComponent(contentTitle || "")}`}
            className="primary-button"
          >
            Selanjutnya →
          </Link>
        )}
      </div>
    )}
    <section className="section">
      <div className="section-heading"><h2>Streaming servers</h2><span>{sources.length}</span></div>
      {sources.length === 0 && !episodeQuery.isLoading && <p className="muted">Tidak ada source yang dikenali. Respons provider perlu diperiksa.</p>}
      <div className="server-list">
        {sources.map(source => <button key={source.id} className={`server-button ${selected?.id === source.id ? "active" : ""}`}
          onClick={() => setSelectedId(source.id)}>
          <strong>{source.serverName}</strong>
          <small>{source.type.toUpperCase()} {source.quality ? `· ${source.quality}` : ""}</small>
          <small>{source.playable ? "Playable" : source.allowed ? "Perlu pemeriksaan" : "Belum diizinkan"}</small>
        </button>)}
      </div>
    </section>
    <p className="muted small">Progress akan tersimpan jika Supabase sudah dikonfigurasi. Player hanya memutar MP4/HLS atau iframe yang sudah diizinkan.</p>
  </div>;
}
