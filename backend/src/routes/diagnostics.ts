import { Router } from "express";
import { config } from "../config";
import { getDiagnostics } from "../diagnostics/tracker";
import { probeEndpoint, probeNames } from "../providers/sanka/probes";

export const diagnosticsRouter = Router();

diagnosticsRouter.use((_req, res, next) => {
  if (config.NODE_ENV === "production") {
    return res.status(404).json({ error: "Diagnostics endpoint is disabled in production." });
  }
  next();
});

diagnosticsRouter.get("/", (_req, res) => {
  res.json({ ...getDiagnostics(), probeNames: probeNames() });
});

diagnosticsRouter.post("/probe", async (req, res) => {
  const result = await probeEndpoint(req.body?.name);
  if (!result) return res.status(400).json({ error: "Pilih satu endpoint yang tersedia." });
  res.json(result);
});
