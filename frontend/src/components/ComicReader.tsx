import { useEffect, useState } from "react";

interface ComicReaderProps {
  images: string[];
  chapterTitle?: string;
  onPrevChapter?: () => void;
  onNextChapter?: () => void;
  onPageChange?: (page: number) => void;
  currentPage?: number;
}

export default function ComicReader({
  images,
  chapterTitle,
  onPrevChapter,
  onNextChapter,
  onPageChange,
  currentPage = 1
}: ComicReaderProps) {
  const [failedIndices, setFailedIndices] = useState<Record<number, number>>({});

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setFailedIndices({});
  }, [images, chapterTitle]);

  if (!images.length) {
    return <div className="notice">Belum ada halaman komik yang dapat ditampilkan.</div>;
  }

  const retryImage = (index: number) => {
    setFailedIndices(prev => ({
      ...prev,
      [index]: (prev[index] || 0) + 1
    }));
  };

  return (
    <div>
      {(chapterTitle || onPrevChapter || onNextChapter) && (
        <div className="reader-header">
          <strong style={{ fontSize: 13 }}>{chapterTitle || "Reader"}</strong>
          <span className="muted small">Hal. {currentPage} / {images.length}</span>
        </div>
      )}

      <div className="comic-reader">
        {images.map((url, index) => {
          const retryCount = failedIndices[index] || 0;
          const isFailed = retryCount < 0;
          const srcWithRetry = retryCount > 0
            ? `${url}${url.includes("?") ? "&" : "?"}retry=${retryCount}`
            : url;

          return (
            <div key={`${index}-${url}`} onClick={() => onPageChange?.(index + 1)}>
              <img
                src={srcWithRetry}
                alt={`Comic page ${index + 1}`}
                loading="lazy"
                className={isFailed ? "image-failed" : undefined}
                onError={event => {
                  (event.currentTarget as HTMLImageElement).classList.add("image-failed");
                  setFailedIndices(prev => ({ ...prev, [index]: -1 }));
                }}
                onLoad={event => {
                  (event.currentTarget as HTMLImageElement).classList.remove("image-failed");
                }}
              />
              {failedIndices[index] === -1 && (
                <button className="retry-button" onClick={() => retryImage(index)}>
                  Muat ulang halaman {index + 1}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="page-counter">
        Total {images.length} halaman
      </div>

      {(onPrevChapter || onNextChapter) && (
        <div className="reader-nav">
          {onPrevChapter && (
            <button className="secondary-button" onClick={onPrevChapter}>
              ← Chapter Sebelumnya
            </button>
          )}
          {onNextChapter && (
            <button className="primary-button" onClick={onNextChapter}>
              Chapter Berikutnya →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
