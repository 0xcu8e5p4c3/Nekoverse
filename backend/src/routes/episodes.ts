import { Router } from "express";
import { z } from "zod";
import { animekompi, donghub, getProvider } from "../providers/sanka";
import { resolveSourcePage } from "../media/source-page";
import { extractMediaSources } from "../providers/sanka/normalize";

export const episodeRouter = Router();
const typeSchema = z.enum(["anime", "donghua", "manga", "manhwa", "manhua"]);
const episodeSlug = z.string().min(1).max(200).regex(/^(?!\.{1,2}$)[\p{L}\p{N}_.\-]+$/u);

episodeRouter.get("/:type/:slug", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.params.type);
    const provider = getProvider(type);
    const episode = await provider.episode(episodeSlug.parse(req.params.slug));
    res.json({ episode });
  } catch (e) { next(e); }
});

episodeRouter.get("/:type/:slug/mirrors", async (req, res, next) => {
  try {
    const type = typeSchema.parse(req.params.type);
    if (type !== "anime") return res.json({ sources: [], supported: false });
    const payload = await animekompi.mirrors(episodeSlug.parse(req.params.slug));
    res.json({ sources: extractMediaSources(payload), raw: payload });
  } catch (e) { next(e); }
});

export const videoResolverRouter = Router();
const videoInput = z.object({
  type: z.enum(["anime", "donghua"]),
  slug: episodeSlug
});

videoResolverRouter.get("/resolve", async (req, res, next) => {
  try {
    const { type, slug } = videoInput.parse(req.query);
    const provider = type === "anime" ? animekompi : donghub;
    const [episodeResult, mirrorResult] = await Promise.allSettled([
      provider.episode(slug),
      type === "anime" ? animekompi.mirrors(slug) : Promise.resolve(undefined)
    ]);
    const episode = episodeResult.status === "fulfilled"
      ? episodeResult.value
      : undefined;
    const mirrors = mirrorResult.status === "fulfilled" ? extractMediaSources(mirrorResult.value) : [];
    if (!episode && mirrors.length === 0 && episodeResult.status === "rejected") throw episodeResult.reason;
    const sources = new Map(mirrors.map(item => [item.id, item]));
    episode?.sources.forEach(item => sources.set(item.id, item));
    if (![...sources.values()].some(item => item.playable)) {
      const pages = [...sources.values()].filter(source => source.type === "external_page").slice(0, 4);
      for (const page of pages) {
        const urls = await resolveSourcePage(page.url, "video");
        for (const source of extractMediaSources({ sources: urls.map(url => ({ url, label: page.serverName })) })) {
          sources.set(source.id, source);
        }
        if (urls.length) break;
      }
    }
    res.json({
      episode: {
        title: episode?.title ?? "Episode",
        previousEpisode: episode?.previousEpisode,
        nextEpisode: episode?.nextEpisode,
        sources: [...sources.values()]
      },
      unavailable: [
        ...(episodeResult.status === "rejected" ? ["episode"] : []),
        ...(mirrorResult.status === "rejected" ? ["mirrors"] : [])
      ]
    });
  } catch (error) { next(error); }
});
