import ComicReader from "../components/ComicReader";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";

const demoPages = [
  "https://placehold.co/720x1100/181521/ffffff?text=Comic+Page+1",
  "https://placehold.co/720x1100/211b30/ffffff?text=Comic+Page+2",
  "https://placehold.co/720x1100/181521/ffffff?text=Comic+Page+3"
];

export default function ReadDemo() {
  const status = useQuery({ queryKey: ["comic-status"], queryFn: api.comicStatus });
  return <div className="page reader-page">
    <h1>Comic Reader Demo</h1>
    <div className="notice">{status.data?.reason || "Comic API belum dikonfigurasi."}</div>
    <p className="muted small">Gambar berikut hanya placeholder UI, bukan halaman komik dari provider.</p>
    <ComicReader images={demoPages} chapterTitle="Demo Chapter 1"/>
  </div>;
}
