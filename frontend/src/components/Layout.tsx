import { NavLink, Outlet } from "react-router-dom";
import { BookOpen, Film, Home, Library, Search, Sparkles, Tv, UserCircle } from "lucide-react";

export default function Layout() {
  const links = [
    { to: "/", label: "Home", icon: Home },
    { to: "/anime", label: "Anime", icon: Tv },
    { to: "/donghua", label: "Donghua", icon: Film },
    { to: "/manga", label: "Manga", icon: BookOpen },
    { to: "/manhwa", label: "Manhwa", icon: Sparkles },
    { to: "/manhua", label: "Manhua", icon: BookOpen },
    { to: "/search", label: "Search", icon: Search },
    { to: "/library", label: "Library", icon: Library },
    { to: "/profile", label: "Profile", icon: UserCircle }
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/" className="brand"><span className="brand-mark">N</span> NekoVerse</NavLink>
        <span className="topbar-note">MVP TEST</span>
      </header>
      <main className="main-content"><Outlet /></main>
      <nav className="bottom-nav">
        {links.map(link => {
          const Icon = link.icon;
          return <NavLink key={link.to} to={link.to} end={link.to === "/"}>
            <Icon size={19}/><span>{link.label}</span>
          </NavLink>;
        })}
      </nav>
    </div>
  );
}
