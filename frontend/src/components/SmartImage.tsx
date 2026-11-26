import { useState } from "react";

interface SmartImageProps {
  src?: string;
  alt: string;
  className?: string;
  showRetry?: boolean;
}

export default function SmartImage(props: SmartImageProps) {
  return <Cover key={props.src} {...props} />;
}

function Cover({ src, alt, className = "", showRetry = false }: SmartImageProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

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
      key={attempt}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={() => setStatus("loaded")}
      onError={() => attempt === 0 ? setAttempt(1) : setStatus("error")}
      style={{ opacity: status === "loading" ? 0 : 1 }}
    />
  </div>;
}
