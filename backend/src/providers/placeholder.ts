import { ContentProvider } from "./sanka/provider.types";
import { ContentType, NormalizedContent } from "../types";

export class PlaceholderProvider implements ContentProvider {
  readonly id: string;
  readonly contentType: ContentType;

  constructor(id: string, contentType: ContentType) {
    this.id = id;
    this.contentType = contentType;
  }

  private notAvailable(): never {
    const err = new Error(`Provider ${this.id} untuk ${this.contentType} belum tersedia. Dokumentasi API endpoint diperlukan.`);
    (err as Error & { statusCode?: number }).statusCode = 501;
    throw err;
  }

  async home(): Promise<NormalizedContent[]> { return []; }
  async latest(): Promise<NormalizedContent[]> { return []; }
  async schedule(): Promise<unknown> { this.notAvailable(); }
  async search(): Promise<NormalizedContent[]> { return []; }
  async detail(): Promise<NormalizedContent> { this.notAvailable(); }
  async episode(): Promise<unknown> { this.notAvailable(); }
}

