import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../api";
import ContentCard from "../components/ContentCard";

export default function Home() {
  const anime = useQuery({ queryKey: ["home", "anime"], queryFn: () => api.home("anime") });
  const donghua = useQuery({ queryKey: ["home", "donghua"], queryFn: () => api.home("donghua") });

  return (
    <div className="page">
      <section className="hero">
        <div className="eyebrow">TELEGRAM MINI APP</div>
        <h1>Watch & Read<br/><span>with NekoVerse</span></h1>
        <p>Anime, donghua, manga, manhwa, dan manhua dalam kategori terpisah.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link to="/search" className="primary-button">Cari konten</Link>
          <Link to="/schedule" className="secondary-button">Jadwal rilis</Link>
        </div>
      </section>

      <ContentSection
        title="Anime"
        to="/anime"
        items={anime.data?.items || []}
        loading={anime.isLoading}
        error={anime.error?.message}
        onRetry={() => anime.refetch()}
      />

      <ContentSection
        title="Donghua"
        to="/donghua"
        items={donghua.data?.items || []}
        loading={donghua.isLoading}
        error={donghua.error?.message}
        onRetry={() => donghua.refetch()}
      />

      <UnavailableSection title="Manga" to="/manga" />
      <UnavailableSection title="Manhwa" to="/manhwa" />
      <UnavailableSection title="Manhua" to="/manhua" />
    </div>
  );
}

function UnavailableSection({ title, to }: { title: string; to: string }) {
  return (
    <section className="section">
      <div className="section-heading">
        <h2>{title}</h2>
        <Link to={to} style={{ color: "#a78bfa", fontSize: 12, fontWeight: 700 }}>
          Buka halaman →
        </Link>
      </div>
      <div className="notice">
        Provider {title} belum tersedia. Integrasi sedang menunggu dokumentasi API endpoint resmi.
      </div>
    </section>
  );
}

function ContentSection({
  title,
  to,
  items,
  loading,
  error,
  onRetry
}: {
  title: string;
  to: string;
  items: any[];
  loading: boolean;
  error?: string;
  onRetry: () => void;
}) {
  return (
    <section className="section">
      <div className="section-heading">
        <h2>{title}</h2>
        <Link to={to} style={{ color: "#a78bfa", fontSize: 12, fontWeight: 700 }}>
          Lihat semua →
        </Link>
      </div>
      {loading && <p className="muted">Memuat konten...</p>}
      {error && (
        <div className="notice">
          <p className="error-text" style={{ marginTop: 0 }}>{error}</p>
          <button className="secondary-button" onClick={onRetry}>Coba lagi</button>
        </div>
      )}
      {!loading && !error && items.length === 0 && <p className="muted">Belum ada data. Periksa respons provider.</p>}
      <div className="content-grid">
        {items.slice(0, 6).map(item => <ContentCard key={item.id} item={item} />)}
      </div>
    </section>
  );
}
