import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../api";

const ADMIN_ID = 9083211680;

export default function Profile() {
  const auth = useQuery({ queryKey: ["telegram-user"], queryFn: api.auth, retry: false });
  const telegramId = auth.data?.user.telegramId || window.Telegram?.WebApp.initDataUnsafe?.user?.id;
  const isAdmin = telegramId === ADMIN_ID;

  return (
    <div className="page">
      <h1>Profile</h1>
      <div className="panel">
        <div className="profile-avatar">N</div>
        <h2>{auth.data?.user.firstName || window.Telegram?.WebApp.initDataUnsafe?.user?.first_name || "NekoVerse User"}</h2>
        <p className="muted">
          {telegramId ? `Telegram ID: ${telegramId}` : "Telegram authentication belum tersedia di browser lokal."}
        </p>
        {auth.error && <p className="notice">{auth.error.message}</p>}
      </div>

      {isAdmin && (
        <div className="panel">
          <h3>Admin Monitoring</h3>
          <p className="muted">Pantau keaktifan endpoint API, response time, dan status server/database.</p>
          <Link to="/admin" className="primary-button">Buka Admin Dashboard</Link>
        </div>
      )}

      <div className="panel">
        <h3>About NekoVerse</h3>
        <p className="muted">MVP testing build · Animekompi + Donghub</p>
      </div>
    </div>
  );
}
