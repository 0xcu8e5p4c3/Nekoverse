import { Router } from "express";

export const comicRouter = Router();

// Comic API endpoints were not included in the uploaded API_REFERENCE.md.
// Keep the contract explicit rather than inventing provider routes.
comicRouter.get("/status", (_req, res) => {
  res.status(200).json({
    enabled: false,
    provider: "sanka-comic",
    reason: "Comic API endpoint reference and response samples are required before integration."
  });
});

comicRouter.get("/provider-status", (_req, res) => {
  res.status(200).json({
    manga: { enabled: false, reason: "Manga API endpoint belum terdokumentasi." },
    manhwa: { enabled: false, reason: "Manhwa API endpoint belum terdokumentasi." },
    manhua: { enabled: false, reason: "Manhua API endpoint belum terdokumentasi." }
  });
});

comicRouter.get("/:slug/chapter/:chapterSlug", (_req, res) => {
  res.status(501).json({
    error: "Comic reader integration is not configured.",
    required: "Provide the Comic API reference for comic detail, chapter list, chapter detail, and image sources."
  });
});
