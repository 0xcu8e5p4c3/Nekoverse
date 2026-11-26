import { useState } from "react";

interface SmartImageProps {
  src?: string;
  alternatives?: string[];
  alt: string;
  className?: string;
  showRetry?: boolean;
}

export default function SmartImage(props: SmartImageProps) {
  const sources = [...new Set([props.src, ...(props.alternatives ?? [])].filter((url): url is string => Boolean(url)))];
  return <Cover key={JSON.stringify(sources)} {...props} sources={sources} />;
}

function Cover({ sources, alt, className = "", showRetry = false }: SmartImageProps & { sources: string[] }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const src = sources[index];

  if (!src || status === "error") {
    return (
      <div className={`poster-empty ${className}`} title={alt}>
        <span>{alt}</span>
        {showRetry && src && attempt === 1 && (
          <button type="button" className="retry-button" onClick={event => {
            event.preventDefault();
            event.stopPropagation();
            setAttempt(2);
            setStatus("loading");
          }}>Coba lagi</button>
        )}
      </div>
    );
  }

  return <div className={`smart-image ${className}`}>
    {status === "loading" && <div className="poster-loading" aria-hidden="true" />}
    <img
      key={`${index}:${attempt}`}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={() => setStatus("loaded")}
      onError={() => {
        if (index + 1 < sources.length) {
          setIndex(index + 1);
          setStatus("loading");
        } else if (attempt === 0) setAttempt(1);
        else setStatus("error");
      }}
      style={{ opacity: status === "loading" ? 0 : 1 }}
    />
  </div>;
}
