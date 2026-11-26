import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { ContentType } from "../types";
import { chapterLink, detailLink } from "../comic-links";
import SmartImage from "../components/SmartImage";

export default function Library() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["library"],
    queryFn: async () => {
      const [bookmarks, history] = await Promise.all([api.bookmarks(), api.history()]);
      return { bookmarks: bookmarks.items, history };
    }
  });

  const handleDeleteBookmark = async (provider: string, contentId: string, contentType: ContentType) => {
    try {
      await api.deleteBookmark(provider, contentId, contentType);
      queryClient.invalidateQueries({ queryKey: ["library"] });
    } catch {}
  };

  return (
    <div className="page">
      <h1>Library</h1>
      {query.isLoading && <p className="muted">Memuat library...</p>}
      {query.error && (
        <div className="notice">
          <p style={{ marginTop: 0 }}>{query.error.message}</p>
          <button className="secondary-button" onClick={() => query.refetch()}>Coba lagi</button>
        </div>
      )}
      {query.data && (
        <>
          <section className="section">
            <div className="section-heading">
              <h2>Bookmarks</h2>
              <span>{query.data.bookmarks.length} item</span>
            </div>
            {query.data.bookmarks.length ? (
              query.data.bookmarks.map((item: any) => (
                <div className="bookmark-card" key={item.id}>
                  <Link to={detailLink(item.content_type, item.content_id, item.provider)} className="bookmark-cover">
                    <SmartImage src={item.cover_url} alt={item.title || "Cover"} />
                  </Link>
                  <div className="bookmark-info">
                    <Link to={detailLink(item.content_type, item.content_id, item.provider)}>
                      <h3>{item.title}</h3>
                    </Link>
                    <span className="type-badge">{item.content_type}</span>
                    <p className="muted small" style={{ margin: "4px 0 0" }}>{item.provider}</p>
                  </div>
                  <button
                    className="secondary-button"
                    style={{ alignSelf: "center", padding: "6px 10px", fontSize: 11 }}
                    onClick={() => handleDeleteBookmark(item.provider, item.content_id, item.content_type)}
                  >
                    Hapus
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">Belum ada bookmark. Simpan judul favorit dari halaman detail.</p>
            )}
          </section>

          <section className="section">
            <div className="section-heading">
              <h2>Continue watching</h2>
              <span>{query.data.history.watch.length}</span>
            </div>
            {query.data.history.watch.length ? (
              query.data.history.watch.map((item: any) => {
                const contentType = item.provider === "donghub" ? "donghua" : "anime";
                return (
                  <Link
                    key={item.id}
                    className="simple-row"
                    style={{ marginBottom: 8 }}
                    to={`/watch/${contentType}/${encodeURIComponent(item.episode_id)}?content=${encodeURIComponent(item.content_id)}&title=${encodeURIComponent(item.content_title || "")}`}
                  >
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <strong>{item.content_title || item.content_id}</strong> · {item.episode_title || item.episode_id}
                    </span>
                    <span className="episode-arrow">›</span>
                  </Link>
                );
              })
            ) : (
              <p className="muted">Belum ada riwayat menonton.</p>
            )}
          </section>

          <section className="section">
            <div className="section-heading">
              <h2>Continue reading</h2>
              <span>{query.data.history.read.length}</span>
            </div>
            {query.data.history.read.length ? (
              query.data.history.read.map((item: any) => {
                const type = /^sanka-(?:[a-z]+-)?(manga|manhwa|manhua)$/.exec(item.provider)?.[1];
                const label = `${item.content_title || item.content_id} · ${item.chapter_title || item.chapter_id} (Hal. ${item.page_number})`;
                return type ? <Link className="simple-row" key={item.id}
                  to={chapterLink(type, item.content_id, item.chapter_id, item.provider, item.page_number)}>
                  {label}
                </Link> : (
                <div className="simple-row" style={{ marginBottom: 8 }} key={item.id}>
                  <span>{label}</span>
                </div>
              );
              })
            ) : (
              <p className="muted">Belum ada riwayat membaca.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
