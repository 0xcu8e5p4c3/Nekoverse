import { Link } from "react-router-dom";
import type { Content } from "../types";
import CoverImage from "./CoverImage";

export default function ContentCard({ item }: { item: Content }) {
  return (
    <Link className="content-card" to={`/content/${item.type}/${encodeURIComponent(item.providerId)}`}>
      <div className="poster">
        <CoverImage src={item.cover} alt={item.title} />
      </div>
      <div className="card-title">{item.title}</div>
      <div className="card-meta">{item.type} · {item.status || item.provider}</div>
    </Link>
  );
}
