import { useEffect, useRef, useState } from "react";

interface ComicReaderProps {
  images: Array<string | null>;
  chapterTitle: string;
  onPrevChapter?: () => void;
  onNextChapter?: () => void;
  onPageChange: (page: number) => void;
  currentPage: number;
  initialPage: number;
}

export default function ComicReader({ images, chapterTitle, onPrevChapter, onNextChapter, onPageChange, currentPage, initialPage }: ComicReaderProps) {
  const reader = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = reader.current;
    if (!root) return;
    const pages = Array.from(root.children);
    if (initialPage > 1) pages[initialPage - 1]?.scrollIntoView();
    else window.scrollTo(0, 0);
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      const visible = entries.find(entry => entry.isIntersecting);
      if (visible) onPageChange(pages.indexOf(visible.target) + 1);
    }, { rootMargin: "-35% 0px -55% 0px" });
    pages.forEach(page => observer.observe(page));
    return () => observer.disconnect();
  }, [images, initialPage, onPageChange]);

  return <div>
    <div className="reader-header">
      <strong>{chapterTitle}</strong>
      <span>Hal. {currentPage} / {images.length}</span>
    </div>
    <div className="comic-reader" ref={reader}>
      {images.map((url, index) => <ComicPage key={index} url={url} page={index + 1} onSelect={onPageChange} />)}
    </div>
    <div className="reader-nav">
      {onPrevChapter && <button className="secondary-button" onClick={onPrevChapter}>← Chapter sebelumnya</button>}
      {onNextChapter && <button className="primary-button" onClick={onNextChapter}>Chapter berikutnya →</button>}
    </div>
  </div>;
}

function ComicPage({ url, page, onSelect }: { url: string | null; page: number; onSelect: (page: number) => void }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  return <div className="comic-page" onClick={() => onSelect(page)}>
    {!url || failed ? (
      <div className="notice">
        <p>Halaman {page} tidak dapat dimuat.</p>
        {url && attempt < 2 && <button className="retry-button" onClick={() => {
          setAttempt(attempt + 1);
          setFailed(false);
        }}>Coba lagi</button>}
      </div>
    ) : <img key={attempt} src={url} alt={`Halaman ${page}`} loading="lazy" decoding="async" onError={() => setFailed(true)} />}
  </div>;
}
