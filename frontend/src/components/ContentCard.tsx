import { Link } from "react-router-dom";
import type { Content } from "../types";
import { detailLink } from "../comic-links";
import SmartImage from "./SmartImage";

export default function ContentCard({ item }: { item: Content }) {
  return (
    <Link className="content-card" to={detailLink(item.type, item.providerId, item.provider)}>
      <div className="poster">
        <SmartImage src={item.cover} alternatives={item.coverAlternatives} alt={item.title} />
      </div>
      <div className="card-title">{item.title}</div>
      <div className="card-meta">{item.type} · {item.status || item.provider}</div>
    </Link>
  );
}
