import { Router } from "express";
import { z } from "zod";
import { animekompi, donghub, getProvider } from "../providers/sanka";

export const catalogRouter = Router();

const typeSchema = z.enum(["anime", "donghua", "manga", "manhwa", "manhua"]);

catalogRouter.get("/provider-status", (_req, res) => {
  res.json({
    providers: [
      { type: "anime", provider: "animekompi", available: true },
      { type: "donghua", provider: "donghub", available: true },
      { type: "manga", provider: "manga", available: false, reason: "API endpoint belum terdokumentasi" },
      { type: "manhwa", provider: "manhwa", available: false, reason: "API endpoint belum terdokumentasi" },
      { type: "manhua", provider: "manhua", available: false, reason: "API endpoint belum terdokumentasi" }
    ]
  });
});

catalogRouter.get("/popular", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.query.type || "donghua");
    const page = z.coerce.number().int().min(1).max(100).default(1).parse(req.query.page);
    if (type !== "donghua") return res.json({ items: [], supported: false });
    res.json({ items: await donghub.popular(page) });
  } catch (e) { next(e); }
});

catalogRouter.get("/genre/:slug", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.query.type || "donghua");
    if (type !== "donghua") return res.json({ items: [], supported: false });
    res.json({ items: await donghub.genre(req.params.slug) });
  } catch (e) { next(e); }
});

catalogRouter.get("/home", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.query.type || "anime");
    res.json({ items: await getProvider(type).home() });
  } catch (e) { next(e); }
});

catalogRouter.get("/latest", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.query.type || "anime");
    const page = z.coerce.number().int().min(1).max(100).default(1).parse(req.query.page);
    res.json({ items: await getProvider(type).latest(page) });
  } catch (e) { next(e); }
});

catalogRouter.get("/schedule", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.query.type || "anime");
    res.json({ schedule: await getProvider(type).schedule() });
  } catch (e) { next(e); }
});

catalogRouter.get("/search", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.query.type || "anime");
    const query = z.string().trim().min(1).max(100).parse(req.query.query);
    const page = z.coerce.number().int().min(1).max(100).default(1).parse(req.query.page);
    res.json({ items: await getProvider(type).search(query, page) });
  } catch (e) { next(e); }
});

catalogRouter.get("/genres", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.query.type || "anime");
    if (type === "donghua") {
      return res.json({ supported: false, message: "Dokumentasi Donghub yang tersedia tidak mencantumkan endpoint daftar semua genre. Gunakan endpoint genre/:slug jika slug diketahui." });
    }
    res.json({ genres: await animekompi.genres() });
  } catch (e) { next(e); }
});

catalogRouter.get("/filter-options", async (_req, res, next) => {
  try { res.json({ options: await animekompi.filterOptions() }); }
  catch (e) { next(e); }
});

catalogRouter.get("/filter", async (req, res, next) => {
  try {
    const params: Record<string, string | string[]> = {};
    for (const [key, value] of Object.entries(req.query)) {
      if (typeof value === "string") params[key] = value;
      else if (Array.isArray(value)) params[key] = value.map(String);
    }
    res.json({ items: await animekompi.filter(params) });
  } catch (e) { next(e); }
});

catalogRouter.get("/:type/detail/:slug", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.params.type);
    res.json({ content: await getProvider(type).detail(req.params.slug) });
  } catch (e) { next(e); }
});
