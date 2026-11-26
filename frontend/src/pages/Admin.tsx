import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";

export default function Admin() {
  const queryClient = useQueryClient();
  const [endpoint, setEndpoint] = useState("");
  const [probeError, setProbeError] = useState("");
  const [probing, setProbing] = useState(false);
  const [probeResults, setProbeResults] = useState<Array<{ name: string; ok: boolean; count?: number; ms: number; error?: string }> | null>(null);

  const statusQuery = useQuery({
    queryKey: ["admin-status"],
    queryFn: api.adminStatus,
    retry: false
  });

  const runProbe = async () => {
    setProbing(true);
    setProbeError("");
    try {
      const res = await api.adminProbe(endpoint);
      setProbeResults(res.results);
      queryClient.invalidateQueries({ queryKey: ["admin-status"] });
    } catch (error) {
      setProbeError(error instanceof Error ? error.message : "Pemeriksaan gagal.");
    } finally {
      setProbing(false);
    }
  };

  if (statusQuery.isLoading) {
    return <div className="page"><p className="muted">Memverifikasi akses admin...</p></div>;
  }

  if (statusQuery.error || !statusQuery.data) {
    return (
      <div className="page">
        <h1>Admin Monitor</h1>
        <div className="notice">
          <p className="error-text" style={{ marginTop: 0 }}>
            {statusQuery.error?.message || "Akses ditolak. Halaman ini khusus untuk admin."}
          </p>
        </div>
      </div>
    );
  }

  const { admin, server, supabase, providers, diagnostics } = statusQuery.data;

  return (
    <div className="page">
      <div className="section-heading">
        <div>
          <div className="eyebrow">ADMIN MONITOR</div>
          <h1 style={{ marginBottom: 4 }}>Endpoint & System</h1>
        </div>
        <select aria-label="Endpoint" value={endpoint} onChange={event => setEndpoint(event.target.value)}>
          <option value="">Pilih endpoint</option>
          {statusQuery.data.probeNames.map(name => <option key={name}>{name}</option>)}
        </select>
        <button className="primary-button" onClick={runProbe} disabled={probing || !endpoint}>
          {probing ? "Memeriksa..." : "Probe Endpoint"}
        </button>
      </div>

      {probeError && <p role="alert">{probeError}</p>}

      <div className="panel">
        <h3>Admin Terverifikasi</h3>
        <p className="muted" style={{ margin: 0 }}>
          {[admin.firstName, admin.lastName].filter(Boolean).join(" ") || "Admin"} · ID: {admin.telegramId}
        </p>
      </div>

      <div className="panel">
        <h3>Status Server & Database</h3>
        <p className="muted" style={{ margin: "4px 0" }}>
          Env: <strong>{server.environment}</strong> · Uptime: <strong>{server.uptimeSeconds}s</strong> · Rate limit: <strong>{server.rateLimitPerMinute}/mnt</strong>
        </p>
        <p className="muted" style={{ margin: "4px 0" }}>
          Bot: <strong>{server.botConfigured ? "Aktif" : "Nonaktif"}</strong> · Supabase: <strong>{supabase.connected ? "Terhubung" : "Terputus"}</strong>
        </p>
        {supabase.counts && (
          <div className="chips" style={{ marginTop: 8 }}>
            <span>Users: {supabase.counts.users}</span>
            <span>Bookmarks: {supabase.counts.bookmarks}</span>
            <span>Watch: {supabase.counts.watchHistory}</span>
            <span>Read: {supabase.counts.readHistory}</span>
          </div>
        )}
      </div>

      <section className="section">
        <div className="section-heading">
          <h2>Provider Kategori</h2>
          <span>{providers.length}</span>
        </div>
        <div className="episode-list">
          {providers.map(p => (
            <div key={p.type} className="simple-row">
              <span className="type-badge">{p.type}</span>
              <span style={{ flex: 1 }}>{p.provider}</span>
              <span style={{ color: p.available ? "#86efac" : "#fca5a5", fontWeight: 700 }}>
                {p.available ? "AKTIF" : "BELUM TERSEDIA"}
              </span>
            </div>
          ))}
        </div>
      </section>

      {probeResults && (
        <section className="section">
          <div className="section-heading">
            <h2>Hasil Probe Terbaru</h2>
            <span>{probeResults.filter(r => r.ok).length}/{probeResults.length} OK</span>
          </div>
          <div className="episode-list">
            {probeResults.map(r => (
              <div key={r.name} className="simple-row">
                <span style={{ flex: 1 }}>{r.name}</span>
                <span className="muted small">{r.ms}ms</span>
                <span style={{ color: r.ok ? "#86efac" : "#fca5a5", fontWeight: 700 }}>
                  {r.ok ? "OK" : r.error || "FAIL"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-heading">
          <h2>Diagnostik Endpoint</h2>
          <span>{diagnostics.summary.length} tercatat</span>
        </div>
        {diagnostics.summary.length === 0 ? (
          <p className="muted">Belum ada panggilan provider tercatat. Klik "Probe Endpoint" untuk menguji sekarang.</p>
        ) : (
          <div className="episode-list">
            {diagnostics.summary.map((d: any) => (
              <div key={`${d.provider}:${d.endpoint}`} className="simple-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{d.provider} · {d.endpoint}</strong>
                  <span style={{ color: d.status === "WORKING" ? "#86efac" : d.status === "SLOW" ? "#fde047" : "#fca5a5", fontWeight: 700 }}>
                    {d.status}
                  </span>
                </div>
                <div className="muted small">
                  HTTP {d.httpStatus ?? "-"} · {d.responseTimeMs}ms · {d.attempts}x coba · {new Date(d.timestamp).toLocaleTimeString()}
                  {d.errorMessage ? ` · ${d.errorMessage}` : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

