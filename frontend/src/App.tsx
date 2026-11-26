import { Component, ReactNode, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: "" };
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Terjadi kesalahan pada aplikasi." };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="page">
          <div className="notice">
            <h2 style={{ marginTop: 0 }}>Terjadi Kesalahan</h2>
            <p className="error-text">{this.state.message}</p>
            <button className="secondary-button" onClick={() => window.location.reload()}>
              Muat ulang halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Search from "./pages/Search";
import Detail from "./pages/Detail";
import Watch from "./pages/Watch";
import Library from "./pages/Library";
import Profile from "./pages/Profile";
import Schedule from "./pages/Schedule";
import Read from "./pages/Read";
import CategoryCatalog from "./pages/CategoryCatalog";
import Komik from "./pages/Komik";
import Admin from "./pages/Admin";

function StartParamHandler() {
  const navigate = useNavigate();
  useEffect(() => {
    const start = window.Telegram?.WebApp.initDataUnsafe?.start_param;
    if (start?.startsWith("anime_")) {
      navigate(`/content/anime/${encodeURIComponent(start.slice(6))}`, { replace: true });
    } else if (start?.startsWith("donghua_")) {
      navigate(`/content/donghua/${encodeURIComponent(start.slice(8))}`, { replace: true });
    } else if (start?.startsWith("search_")) {
      navigate(`/search?q=${encodeURIComponent(start.slice(7))}`, { replace: true });
    }
  }, [navigate]);
  return null;
}

export default function App() {
  return <ErrorBoundary>
    <StartParamHandler/>
    <Routes>
      <Route element={<Layout/>}>
        <Route path="/" element={<Home/>}/>
        <Route path="/anime" element={<CategoryCatalog key="anime" type="anime" title="Anime"/>}/>
        <Route path="/donghua" element={<CategoryCatalog key="donghua" type="donghua" title="Donghua"/>}/>
        <Route path="/manga" element={<CategoryCatalog key="manga" type="manga" title="Manga"/>}/>
        <Route path="/manhwa" element={<CategoryCatalog key="manhwa" type="manhwa" title="Manhwa"/>}/>
        <Route path="/manhua" element={<CategoryCatalog key="manhua" type="manhua" title="Manhua"/>}/>
        <Route path="/komik" element={<Komik/>}/>
        <Route path="/search" element={<Search/>}/>
        <Route path="/schedule" element={<Schedule/>}/>
        <Route path="/content/:type/:slug" element={<Detail/>}/>
        <Route path="/watch/:type/:slug" element={<Watch/>}/>
        <Route path="/library" element={<Library/>}/>
        <Route path="/profile" element={<Profile/>}/>
        <Route path="/admin" element={<Admin/>}/>
        <Route path="/read/:type/:slug/:chapter" element={<Read/>}/>
        <Route path="*" element={<div className="page"><h1>Page not found</h1></div>}/>
      </Route>
    </Routes>
  </ErrorBoundary>;
}
