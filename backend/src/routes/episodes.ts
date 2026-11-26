import { Router } from "express";
import { z } from "zod";
import { animekompi, getProvider } from "../providers/sanka";
import { extractMediaSources } from "../providers/sanka/normalize";

export const episodeRouter = Router();
const typeSchema = z.enum(["anime", "donghua", "manga", "manhwa", "manhua"]);

episodeRouter.get("/:type/:slug", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.params.type);
    const provider = getProvider(type);
    const episode = await provider.episode(req.params.slug);
    res.json({ episode });
  } catch (e) { next(e); }
});

episodeRouter.get("/:type/:slug/mirrors", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.params.type);
    if (type !== "anime") return res.json({ sources: [], supported: false });
    const payload = await animekompi.mirrors(req.params.slug);
    res.json({ sources: extractMediaSources(payload), raw: payload });
  } catch (e) { next(e); }
});
