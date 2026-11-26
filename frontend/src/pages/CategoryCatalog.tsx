import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../api";
import ContentCard from "../components/ContentCard";
import type { ContentType } from "../types";

interface CategoryCatalogProps {
  type: ContentType;
  title: string;
}

const isComicType = (type: ContentType) => type === "manga" || type === "manhwa" || type === "manhua";

export default function CategoryCatalog({ type, title }: CategoryCatalogProps) {
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState<"home" | "latest" | "popular">("home");
  const comic = isComicType(type);

  const status = useQuery({ queryKey: ["provider-status"], queryFn: api.providerStatus, enabled: comic });
  const unavailable = comic && !status.data?.providers.some(provider => provider.type === type && provider.available);

  const query = useQuery({
    queryKey: ["catalog", type, mode, page],
    queryFn: () => mode === "popular" ? api.popular(type, page) : mode === "latest" ? api.latest(type, page) : api.home(type),
    enabled: !unavailable
  });

  const items = query.data?.items || [];

  return (
    <div className="page">
      <div className="section-heading">
        <div>
          <div className="eyebrow">KATEGORI</div>
          <h1 style={{ marginBottom: 4 }}>{title}</h1>
        </div>
        <Link to={`/search?type=${type}`} className="secondary-button">
          Cari {title}
        </Link>
      </div>

      {comic && status.isPending ? <p>Memeriksa provider...</p> : unavailable ? (
        <div className="notice">{status.error?.message || `Provider ${title} belum terhubung.`}</div>
      ) : (
        <>
          <div className="segmented">
            {(type === "anime" ? ["home", "latest"] as const : ["home", "latest", "popular"] as const).map(option => (
              <button key={option} className={mode === option ? "active" : ""} onClick={() => { setMode(option); setPage(1); }}>
                {{ home: "Beranda", latest: "Terbaru", popular: "Populer" }[option]}
              </button>
            ))}
          </div>
          {query.isLoading && <p className="muted">Memuat katalog {title}...</p>}
          {query.error && (
            <div className="notice">
              <p className="error-text" style={{ marginTop: 0 }}>{query.error.message}</p>
              <button className="secondary-button" onClick={() => query.refetch()}>
                Coba lagi
              </button>
            </div>
          )}
          {!query.isLoading && !query.error && items.length === 0 && (
            <p className="muted">Belum ada data {title} pada halaman ini.</p>
          )}
          <div className="content-grid">
            {items.map(item => (
              <ContentCard key={item.id} item={item} />
            ))}
          </div>
          {mode !== "home" && <div className="episode-nav">
            <button
              className="secondary-button"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
            >
              ← Sebelumnya
            </button>
            <span className="muted" style={{ alignSelf: "center" }}>Halaman {page}</span>
            <button
              className="secondary-button"
              disabled={items.length === 0 || page >= 100}
              onClick={() => setPage(p => p + 1)}
            >
              Berikutnya →
            </button>
          </div>}
        </>
      )}
    </div>
  );
}

