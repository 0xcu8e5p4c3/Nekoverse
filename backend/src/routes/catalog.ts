import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { getDiagnostics } from "../diagnostics/tracker";
import { animekompi, comicProviders, donghub, getProvider, providerAvailability } from "../providers/sanka";

export const catalogRouter = Router();
export const providerRouter = Router();

const typeSchema = z.enum(["anime", "donghua", "manga", "manhwa", "manhua"]);

providerRouter.get("/", (_req, res) => res.json({ providers: providerAvailability }));
providerRouter.get("/health", (_req, res) => {
  const { summary } = getDiagnostics();
  res.json({ providers: providerAvailability.map(provider => {
    const records = summary.filter(record => record.provider === provider.provider || (provider.provider.startsWith("sanka-") && record.provider === "comic"));
    const latest = records.reduce<(typeof records)[number] | undefined>(
      (last, record) => !last || record.timestamp > last.timestamp ? record : last, undefined
    );
    return { ...provider, status: provider.available ? latest?.status ?? "UNKNOWN" : "DISABLED", lastChecked: latest?.timestamp };
  }) });
});

catalogRouter.get("/provider-status", (_req, res) => res.json({ providers: providerAvailability }));

catalogRouter.get("/popular", async (req, res, next) => {
  try {
    const type = typeSchema.parse(res.locals.category ?? (req.query.type || "donghua"));
    const page = z.coerce.number().int().min(1).max(100).default(1).parse(req.query.page);
    if (type === "anime") return res.json({ items: [], supported: false });
    const provider = type === "donghua" ? donghub : comicProviders[type];
    res.json({ items: await provider.popular(page) });
  } catch (e) { next(e); }
});

catalogRouter.get("/genre/:slug", async (req, res, next) => {
  try {
    const type = typeSchema.parse(res.locals.category ?? (req.query.type || "donghua"));
    if (type !== "donghua") return res.json({ items: [], supported: false });
    res.json({ items: await donghub.genre(req.params.slug) });
  } catch (e) { next(e); }
});

catalogRouter.get("/home", async (req, res, next) => {
  try {
    const type = typeSchema.parse(res.locals.category ?? (req.query.type || "anime"));
    res.json({ items: await getProvider(type).home() });
  } catch (e) { next(e); }
});

catalogRouter.get("/latest", async (req, res, next) => {
  try {
    const type = typeSchema.parse(res.locals.category ?? (req.query.type || "anime"));
    const page = z.coerce.number().int().min(1).max(100).default(1).parse(req.query.page);
    res.json({ items: await getProvider(type).latest(page) });
  } catch (e) { next(e); }
});

catalogRouter.get("/schedule", async (req, res, next) => {
  try {
    const type = typeSchema.parse(res.locals.category ?? (req.query.type || "anime"));
    res.json({ schedule: await getProvider(type).schedule() });
  } catch (e) { next(e); }
});

catalogRouter.get("/search", async (req, res, next) => {
  try {
    const type = typeSchema.parse(res.locals.category ?? (req.query.type || "anime"));
    const query = z.string().trim().min(1).max(100).parse(req.query.query);
    const page = z.coerce.number().int().min(1).max(100).default(1).parse(req.query.page);
    res.json({ items: await getProvider(type).search(query, page) });
  } catch (e) { next(e); }
});

catalogRouter.get("/genres", async (req, res, next) => {
  try {
    const type = typeSchema.parse(res.locals.category ?? (req.query.type || "anime"));
    if (type !== "anime") return res.json({ supported: false });
    res.json({ genres: await animekompi.genres() });
  } catch (e) { next(e); }
});

catalogRouter.get("/filter-options", async (req, res, next) => {
  try {
    if (typeSchema.parse(res.locals.category ?? (req.query.type || "anime")) !== "anime") return res.json({ supported: false });
    res.json({ options: await animekompi.filterOptions() });
  } catch (e) { next(e); }
});

catalogRouter.get("/filter", async (req, res, next) => {
  try {
    if (res.locals.category && res.locals.category !== "anime") return res.json({ items: [], supported: false });
    const params: Record<string, string | string[]> = {};
    for (const [key, value] of Object.entries(req.query)) {
      if (typeof value === "string") params[key] = value;
      else if (Array.isArray(value)) params[key] = value.map(String);
    }
    res.json({ items: await animekompi.filter(params) });
  } catch (e) { next(e); }
});

async function sendDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const type = typeSchema.parse(res.locals.category ?? req.params.type);
    const slug = z.string().min(1).max(200).regex(/^[^/\\?#]+$/).parse(req.params.slug);
    const provider = z.string().max(64).optional().parse(req.query.provider);
    const content = type === "anime" || type === "donghua"
      ? await getProvider(type).detail(slug)
      : await comicProviders[type].detail(slug, provider);
    res.json({ content });
  } catch (error) { next(error); }
}

catalogRouter.get("/:type/detail/:slug", sendDetail);

export function categoryRouter(type: z.infer<typeof typeSchema>) {
  const router = Router();
  router.use((_req, res, next) => {
    res.locals.category = type;
    next();
  });
  router.get("/detail/:slug", sendDetail);
  router.use((req, res, next) => {
    if (/^\/[^/]+\/detail\//i.test(req.path)) return res.sendStatus(404);
    next();
  }, catalogRouter);
  return router;
}
