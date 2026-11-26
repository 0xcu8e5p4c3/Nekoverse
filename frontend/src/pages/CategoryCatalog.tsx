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
  const comic = isComicType(type);

  const query = useQuery({
    queryKey: ["catalog", type, page],
    queryFn: () => (page === 1 ? api.home(type) : api.latest(type, page)),
    enabled: !comic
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

      {comic ? (
        <div className="panel provider-unavailable">
          <h2>Provider {title} Belum Tersedia</h2>
          <p>
            Integrasi API untuk {title} sedang menunggu dokumentasi endpoint resmi dan contoh payload.
            Kategori ini sengaja dipisahkan dan tidak menampilkan konten dari kategori lain.
          </p>
          <Link to="/read-demo" className="secondary-button">
            Lihat Demo Comic Reader
          </Link>
        </div>
      ) : (
        <>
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
          <div className="episode-nav">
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
              disabled={items.length === 0}
              onClick={() => setPage(p => p + 1)}
            >
              Berikutnya →
            </button>
          </div>
        </>
      )}
    </div>
  );
}

