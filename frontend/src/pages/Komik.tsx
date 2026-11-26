import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import ContentCard from "../components/ContentCard";
import type { ComicContentType } from "../types";

const COMIC_TYPES: { value: ComicContentType; label: string }[] = [
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "manhua", label: "Manhua" }
];

export default function Komik({ initialType = "manga" }: { initialType?: ComicContentType }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramType = searchParams.get("type") as ComicContentType | null;
  const resolvedInitial = paramType && COMIC_TYPES.some(t => t.value === paramType) ? paramType : initialType;

  const [selected, setSelected] = useState<ComicContentType>(resolvedInitial);

  useEffect(() => {
    if (paramType && COMIC_TYPES.some(t => t.value === paramType)) {
      setSelected(paramType);
    }
  }, [paramType]);

  const handleSelect = (type: ComicContentType) => {
    setSelected(type);
    setSearchParams({ type });
  };

  const activeLabel = COMIC_TYPES.find(t => t.value === selected)?.label || "Manga";

  const statusQuery = useQuery({
    queryKey: ["comic-provider-status"],
    queryFn: api.providerStatus
  });

  const providerInfo = statusQuery.data?.providers.find(p => p.type === selected);

  const catalogQuery = useQuery({
    queryKey: ["catalog", selected],
    queryFn: () => api.home(selected),
    enabled: Boolean(providerInfo?.available)
  });

  const items = catalogQuery.data?.items || [];

  return (
    <div className="page">
      <div className="section-heading">
        <div>
          <div className="eyebrow">KOMIK</div>
          <h1 style={{ marginBottom: 4 }}>{activeLabel}</h1>
        </div>
        <Link to={`/search?type=${selected}`} className="secondary-button">
          Cari {activeLabel}
        </Link>
      </div>

      <div className="segmented" role="tablist" aria-label="Filter jenis komik">
        {COMIC_TYPES.map(t => (
          <button
            key={t.value}
            role="tab"
            aria-selected={selected === t.value}
            className={selected === t.value ? "active" : ""}
            onClick={() => handleSelect(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!providerInfo?.available ? (
        <div className="panel provider-unavailable">
          <h2>Provider {activeLabel} Belum Tersedia</h2>
          <p>
            {providerInfo?.reason || `Integrasi API untuk ${activeLabel} sedang menunggu dokumentasi endpoint resmi.`}
            {" "}Data {activeLabel} dipisahkan dari kategori komik lainnya.
          </p>
          <Link to="/read-demo" className="secondary-button">
            Lihat Demo Comic Reader
          </Link>
        </div>
      ) : (
        <>
          {catalogQuery.isLoading && <p className="muted">Memuat katalog {activeLabel}...</p>}
          {catalogQuery.error && (
            <div className="notice">
              <p className="error-text" style={{ marginTop: 0 }}>{catalogQuery.error.message}</p>
              <button className="secondary-button" onClick={() => catalogQuery.refetch()}>Coba lagi</button>
            </div>
          )}
          {!catalogQuery.isLoading && !catalogQuery.error && items.length === 0 && (
            <p className="muted">Belum ada data {activeLabel}.</p>
          )}
          <div className="content-grid">
            {items.map(item => <ContentCard key={item.id} item={item} />)}
          </div>
        </>
      )}
    </div>
  );
}

