import { ContentType, NormalizedContent } from "../../types";

export interface ContentProvider {
  readonly id: string;
  readonly contentType: ContentType;
  home(): Promise<NormalizedContent[]>;
  latest(page?: number): Promise<NormalizedContent[]>;
  schedule(): Promise<unknown>;
  search(query: string, page?: number): Promise<NormalizedContent[]>;
  detail(slug: string): Promise<NormalizedContent>;
  episode(slug: string): Promise<unknown>;
  genres?(): Promise<unknown>;
}
