import { Router } from "express";
import { config } from "../config";
import { getDiagnostics } from "../diagnostics/tracker";
import { animekompi, donghub } from "../providers/sanka";

export const diagnosticsRouter = Router();

diagnosticsRouter.use((_req, res, next) => {
  if (config.NODE_ENV === "production") {
    return res.status(404).json({ error: "Diagnostics endpoint is disabled in production." });
  }
  next();
});

diagnosticsRouter.get("/", (_req, res) => {
  res.json(getDiagnostics());
});

diagnosticsRouter.get("/probe", async (_req, res) => {
  const checks = [
    { name: "animekompi:home", fn: () => animekompi.home() },
    { name: "animekompi:latest", fn: () => animekompi.latest(1) },
    { name: "animekompi:schedule", fn: () => animekompi.schedule() },
    { name: "donghub:home", fn: () => donghub.home() },
    { name: "donghub:latest", fn: () => donghub.latest(1) },
    { name: "donghub:popular", fn: () => donghub.popular(1) },
    { name: "donghub:schedule", fn: () => donghub.schedule() }
  ];

  const results = [];
  for (const check of checks) {
    try {
      const data = await check.fn();
      const count = Array.isArray(data) ? data.length : 1;
      results.push({ name: check.name, ok: true, count });
    } catch (err) {
      results.push({ name: check.name, ok: false, error: err instanceof Error ? err.message : "Failed" });
    }
  }
  res.json({ probedAt: new Date().toISOString(), results, diagnostics: getDiagnostics().summary });
});

