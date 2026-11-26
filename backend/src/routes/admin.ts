import { Router } from "express";
import { config } from "../config";
import { getSupabase } from "../db/supabase";
import { getDiagnostics } from "../diagnostics/tracker";
import { requireAdmin, requireTelegramAuth } from "../middleware/auth";
import { animekompi, donghub } from "../providers/sanka";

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
    diagnostics: getDiagnostics()
  });
});

adminRouter.post("/probe", async (_req, res) => {
  const checks = [
    { name: "animekompi:home", fn: () => animekompi.home() },
    { name: "animekompi:latest", fn: () => animekompi.latest(1) },
    { name: "animekompi:schedule", fn: () => animekompi.schedule() },
    { name: "animekompi:genres", fn: () => animekompi.genres() },
    { name: "donghub:home", fn: () => donghub.home() },
    { name: "donghub:latest", fn: () => donghub.latest(1) },
    { name: "donghub:popular", fn: () => donghub.popular(1) },
    { name: "donghub:schedule", fn: () => donghub.schedule() }
  ];

  const results = [];
  for (const check of checks) {
    const started = Date.now();
    try {
      const data = await check.fn();
      const count = Array.isArray(data) ? data.length : 1;
      results.push({ name: check.name, ok: true, count, ms: Date.now() - started });
    } catch (err) {
      results.push({
        name: check.name,
        ok: false,
        ms: Date.now() - started,
        error: err instanceof Error ? err.message : "Failed"
      });
    }
  }

  res.json({
    probedAt: new Date().toISOString(),
    results,
    diagnostics: getDiagnostics()
  });
});

