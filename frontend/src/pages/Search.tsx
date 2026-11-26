import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { useSearchParams } from "react-router-dom";
import ContentCard from "../components/ContentCard";
import type { ContentType } from "../types";

const TYPES: { value: ContentType; label: string }[] = [
  { value: "anime", label: "Anime" },
  { value: "donghua", label: "Donghua" },
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "manhua", label: "Manhua" }
];

const isComic = (t: ContentType) => t === "manga" || t === "manhwa" || t === "manhua";

export default function Search() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialType = (searchParams.get("type") as ContentType) || "anime";
  const validInitialType = TYPES.some(t => t.value === initialType) ? initialType : "anime";

  const [type, setType] = useState<ContentType>(validInitialType);
  const [query, setQuery] = useState(initialQuery);
  const [submitted, setSubmitted] = useState(initialQuery);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      setSubmitted(initialQuery);
    }
  }, [initialQuery]);

  const result = useQuery({
    queryKey: ["search", type, submitted],
    queryFn: () => api.search(type, submitted),
    enabled: submitted.length > 0 && !isComic(type)
  });

  return (
    <div className="page">
      <h1>Search</h1>
      <div className="segmented">
        {TYPES.map(t => (
          <button
            key={t.value}
            className={type === t.value ? "active" : ""}
            onClick={() => setType(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isComic(type) ? (
        <div className="notice">
          Pencarian untuk kategori <strong>{type}</strong> belum tersedia karena API provider komik belum terintegrasi.
        </div>
      ) : (
        <>
          <form className="search-form" onSubmit={e => { e.preventDefault(); setSubmitted(query.trim()); }}>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder={`Cari judul ${type}...`} />
            <button className="primary-button" type="submit">Cari</button>
          </form>
          {result.isLoading && <p className="muted">Mencari...</p>}
          {result.error && (
            <div className="notice">
              <p className="error-text" style={{ marginTop: 0 }}>{result.error.message}</p>
              <button className="secondary-button" onClick={() => result.refetch()}>Coba lagi</button>
            </div>
          )}
          {result.data && result.data.items.length === 0 && (
            <p className="muted">Tidak ada hasil ditemukan untuk "{submitted}".</p>
          )}
          {result.data && result.data.items.length > 0 && (
            <div className="content-grid">
              {result.data.items.map(item => <ContentCard key={item.id} item={item} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
