import { Router } from "express";
import { config } from "../config";
import { getSupabase } from "../db/supabase";
import { getDiagnostics } from "../diagnostics/tracker";
import { requireAdmin, requireTelegramAuth } from "../middleware/auth";
import { probeEndpoint, probeNames } from "../providers/sanka/probes";

export const adminRouter = Router();

adminRouter.use(requireTelegramAuth, requireAdmin);

async function getSupabaseStats() {
  const supabase = getSupabase();
  if (!supabase) return { connected: false, counts: null };

  try {
    const [users, bookmarks, watch, read] = await Promise.all([
      supabase.from("users").select("*", { count: "exact", head: true }),
      supabase.from("bookmarks").select("*", { count: "exact", head: true }),
      supabase.from("watch_history").select("*", { count: "exact", head: true }),
      supabase.from("read_history").select("*", { count: "exact", head: true })
    ]);
    return {
      connected: !users.error,
      counts: {
        users: users.count ?? 0,
        bookmarks: bookmarks.count ?? 0,
        watchHistory: watch.count ?? 0,
        readHistory: read.count ?? 0
      }
    };
  } catch {
    return { connected: false, counts: null };
  }
}

adminRouter.get("/status", async (req, res) => {
  const supabase = await getSupabaseStats();
  res.json({
    admin: {
      telegramId: req.telegramUser?.telegramId,
      firstName: req.telegramUser?.firstName,
      lastName: req.telegramUser?.lastName,
      username: req.telegramUser?.username
    },
    server: {
      uptimeSeconds: Math.floor(process.uptime()),
      environment: config.NODE_ENV,
      botConfigured: Boolean(config.BOT_TOKEN),
      webhookConfigured: Boolean(config.WEBHOOK_URL),
      rateLimitPerMinute: config.SANKA_RATE_LIMIT_PER_MINUTE,
      cacheTtlSeconds: config.SANKA_CACHE_TTL_SECONDS,
      timestamp: new Date().toISOString()
    },
    supabase,
    providers: [
      { type: "anime", provider: "animekompi", available: true },
      { type: "donghua", provider: "donghub", available: true },
      { type: "manga", provider: "manga", available: false },
      { type: "manhwa", provider: "manhwa", available: false },
      { type: "manhua", provider: "manhua", available: false }
    ],
    probeNames: probeNames(),
    diagnostics: getDiagnostics()
  });
});

adminRouter.post("/probe", async (req, res) => {
  const result = await probeEndpoint(req.body?.name);
  if (!result) return res.status(400).json({ error: "Pilih satu endpoint yang tersedia." });
  res.json({ probedAt: new Date().toISOString(), results: [result], diagnostics: getDiagnostics() });
});
