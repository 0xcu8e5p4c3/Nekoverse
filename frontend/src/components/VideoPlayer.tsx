import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import type { MediaSource } from "../types";

export default function VideoPlayer({ source, onProgress }: { source?: MediaSource; onProgress?: (position: number, duration: number) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !source || (source.type !== "hls" && source.type !== "mp4")) return;
    setError("");
    let hls: Hls | null = null;
    let lastSavedAt = 0;
    const handleTimeUpdate = () => {
      if (!onProgress || !Number.isFinite(video.duration) || video.duration <= 0) return;
      const now = Date.now();
      if (now - lastSavedAt >= 15000) {
        lastSavedAt = now;
        onProgress(video.currentTime, video.duration);
      }
    };
    video.addEventListener("timeupdate", handleTimeUpdate);

    if (source.type === "mp4") {
      video.src = source.url;
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = source.url;
    } else if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hls.loadSource(source.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) setError("Stream HLS gagal dimuat. Coba server lain.");
      });
    } else {
      setError("Browser ini tidak mendukung HLS.");
    }

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [source?.id, onProgress]);

  if (!source) return <div className="player-placeholder">Pilih server untuk memulai streaming.</div>;
  if (source.type === "iframe") {
    if (!source.allowed) return <div className="notice">Embed belum diizinkan. Periksa hostname provider dan konfigurasi ALLOWED_EMBED_HOSTS.</div>;
    return <iframe className="embed-player" src={source.url} title="Authorized streaming embed"
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen sandbox="allow-scripts allow-presentation" referrerPolicy="strict-origin-when-cross-origin" />;
  }
  if (source.type === "external_page" && source.url.startsWith("https://")) {
    return <a className="secondary-button" href={source.url} target="_blank" rel="noopener noreferrer">Buka sumber eksternal</a>;
  }
  if (!source.playable) {
    return <div className="notice">Sumber ini bukan direct video atau embed yang sudah diizinkan. Tidak diputar otomatis.</div>;
  }

  return <div className="video-wrap">
    <video ref={videoRef} controls playsInline preload="metadata" onError={() => setError("Video gagal dimuat. Coba server lain.")} />
    {error && <div className="player-error">{error}</div>}
  </div>;
}
