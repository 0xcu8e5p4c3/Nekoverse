import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { comicProviders, providerAvailability } from "../providers/sanka";
import { comicEnabled } from "../providers/sanka/comic.adapter";

export const comicRouter = Router();
export const comicResolverRouter = Router();
const slugSchema = z.string().min(1).max(200).regex(/^(?!\.{1,2}$)[\p{L}\p{N}_.\-]+$/u);
const typeSchema = z.enum(["manga", "manhwa", "manhua"]);

comicRouter.get("/status", (_req, res) => {
  res.json({ enabled: comicEnabled, provider: "sanka-comic",
    reason: comicEnabled ? undefined : "Host gambar komik yang diizinkan belum dikonfigurasi." });
});

comicRouter.get("/provider-status", (_req, res) => {
  res.json(Object.fromEntries(providerAvailability.slice(2).map(provider => [
    provider.type, { enabled: provider.available, reason: provider.reason }
  ])));
});

async function resolveChapter(req: Request, res: Response, next: NextFunction) {
  try {
    const type = typeSchema.parse(req.query.type ?? "manga");
    const slug = slugSchema.parse(req.params.slug ?? req.query.slug);
    const chapter = slugSchema.parse(req.params.chapterSlug ?? req.query.chapter);
    const provider = z.string().max(64).optional().parse(req.query.provider);
    res.json(await comicProviders[type].chapter(slug, chapter, provider));
  } catch (error) { next(error); }
}

comicResolverRouter.get("/resolve", resolveChapter);
comicRouter.get("/:slug/chapter/:chapterSlug", resolveChapter);
