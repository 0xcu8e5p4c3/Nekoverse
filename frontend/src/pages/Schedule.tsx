import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../api";

function renderScheduleGroups(raw: unknown, type: "anime" | "donghua") {
  const payload = (raw as any)?.data ?? raw;
  if (!payload || typeof payload !== "object") return null;

  const entries: Array<{ day: string; items: any[] }> = [];
  if (Array.isArray(payload)) {
    for (const item of payload) {
      if (item && typeof item === "object") {
        const day = item.day || item.hari || item.name || item.title;
        const list = item.animeList || item.anime || item.donghua || item.list || item.items;
        if (day && Array.isArray(list)) entries.push({ day: String(day), items: list });
      }
    }
  } else {
    for (const [key, val] of Object.entries(payload as Record<string, unknown>)) {
      if (Array.isArray(val) && val.length > 0) {
        entries.push({ day: key, items: val });
      }
    }
  }

  if (entries.length === 0) return null;

  return entries.map(group => (
    <section className="section" key={group.day}>
      <div className="section-heading">
        <h2 style={{ textTransform: "capitalize" }}>{group.day}</h2>
        <span>{group.items.length}</span>
      </div>
      <div className="episode-list">
        {group.items.map((item: any, i: number) => {
          const title = item.title || item.name || item.anime_name || item.judul || `Item ${i + 1}`;
          const slug = item.slug || item.id;
          const time = item.time || item.release_time || item.jam;
          if (slug) {
            return (
              <Link key={`${group.day}-${i}`} to={`/content/${type}/${encodeURIComponent(String(slug))}`} className="simple-row">
                <span style={{ flex: 1 }}>{String(title).replace(/\s+/g, " ").trim()}</span>
                {time && <span className="muted small">{String(time)}</span>}
                <span className="episode-arrow">›</span>
              </Link>
            );
          }
          return (
            <div key={`${group.day}-${i}`} className="simple-row">
              <span style={{ flex: 1 }}>{String(title).replace(/\s+/g, " ").trim()}</span>
              {time && <span className="muted small">{String(time)}</span>}
            </div>
          );
        })}
      </div>
    </section>
  ));
}

export default function Schedule() {
  const [type, setType] = useState<"anime" | "donghua">("anime");
  const query = useQuery({ queryKey: ["schedule", type], queryFn: () => api.schedule(type) });

  const groups = query.data ? renderScheduleGroups(query.data.schedule, type) : null;

  return (
    <div className="page">
      <h1>Release Schedule</h1>
      <div className="segmented">
        <button className={type === "anime" ? "active" : ""} onClick={() => setType("anime")}>Anime</button>
        <button className={type === "donghua" ? "active" : ""} onClick={() => setType("donghua")}>Donghua</button>
      </div>
      {query.isLoading && <p className="muted">Memuat jadwal...</p>}
      {query.error && (
        <div className="notice">
          <p className="error-text" style={{ marginTop: 0 }}>{query.error.message}</p>
          <button className="secondary-button" onClick={() => query.refetch()}>Coba lagi</button>
        </div>
      )}
      {groups || (query.data && <pre className="raw-json">{JSON.stringify(query.data.schedule, null, 2)}</pre>)}
    </div>
  );
}
