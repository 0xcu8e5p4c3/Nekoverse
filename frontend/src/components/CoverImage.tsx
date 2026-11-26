import { useState } from "react";

interface CoverImageProps {
  src?: string;
  alt: string;
  className?: string;
  showRetry?: boolean;
}

function titleInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "NV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export default function CoverImage({ src, alt, className = "", showRetry = false }: CoverImageProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(src ? "loading" : "error");
  const [retryCount, setRetryCount] = useState(0);

  const effectiveSrc = src
    ? retryCount > 0
      ? `${src}${src.includes("?") ? "&" : "?"}_r=${retryCount}`
      : src
    : undefined;

  const handleError = () => {
    if (retryCount === 0) {
      // One automatic retry for transient network failures
      setRetryCount(1);
    } else {
      setStatus("error");
    }
  };

  if (!effectiveSrc || status === "error") {
    return (
      <div className={`poster-empty ${className}`} title={alt}>
        <span>{titleInitials(alt)}</span>
        {showRetry && src && (
          <button
            type="button"
            className="retry-button"
            style={{ marginTop: 6, fontSize: 10, padding: "3px 8px" }}
            onClick={e => {
              e.preventDefault();
              e.stopPropagation();
              setStatus("loading");
              setRetryCount(c => c + 1);
            }}
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {status === "loading" && <div className="poster-loading" aria-hidden="true" />}
      <img
        src={effectiveSrc}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setStatus("loaded")}
        onError={handleError}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: status === "loading" ? "none" : "block"
        }}
      />
    </>
  );
}

