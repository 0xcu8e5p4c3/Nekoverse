import { Router } from "express";
import { z } from "zod";
import { requireTelegramAuth } from "../middleware/auth";
import { getSupabase } from "../db/supabase";

export const userRouter = Router();
userRouter.use(requireTelegramAuth);

function dbContext(req: any, res: any) {
  const supabase = getSupabase();
  const userId = req.telegramUser?.dbId;
  if (!supabase || !userId) {
    res.status(503).json({ error: "Supabase is not configured or user is not persisted. Configure Supabase to enable personal library." });
    return null;
  }
  return { supabase, userId };
}

userRouter.get("/bookmarks", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const { data, error } = await ctx.supabase.from("bookmarks").select("*").eq("user_id", ctx.userId).order("created_at", { ascending: false });
    if (error) throw error;
    res.json({ items: data });
  } catch (e) { next(e); }
});

userRouter.post("/bookmarks", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const body = z.object({
      contentType: z.enum(["anime", "donghua", "manga", "manhwa", "manhua"]),
      provider: z.string().min(1),
      contentId: z.string().min(1),
      title: z.string().min(1),
      coverUrl: z.string().url().optional()
    }).parse(req.body);
    const { data, error } = await ctx.supabase.from("bookmarks").upsert({
      user_id: ctx.userId,
      content_type: body.contentType,
      provider: body.provider,
      content_id: body.contentId,
      title: body.title,
      cover_url: body.coverUrl
    }, { onConflict: "user_id,content_type,provider,content_id" }).select().single();
    if (error) throw error;
    res.json({ item: data });
  } catch (e) { next(e); }
});

userRouter.delete("/bookmarks", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const contentId = z.string().min(1).parse(req.query.contentId);
    const provider = z.string().min(1).parse(req.query.provider);
    const contentType = z.enum(["anime", "donghua", "manga", "manhwa", "manhua"]).optional().parse(req.query.contentType);
    const deletion = ctx.supabase.from("bookmarks").delete()
      .eq("user_id", ctx.userId).eq("content_id", contentId).eq("provider", provider);
    if (contentType) deletion.eq("content_type", contentType);
    const { error } = await deletion;
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

userRouter.get("/history", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const [watch, read] = await Promise.all([
      ctx.supabase.from("watch_history").select("*").eq("user_id", ctx.userId).order("updated_at", { ascending: false }).limit(50),
      ctx.supabase.from("read_history").select("*").eq("user_id", ctx.userId).order("updated_at", { ascending: false }).limit(50)
    ]);
    if (watch.error) throw watch.error;
    if (read.error) throw read.error;
    res.json({ watch: watch.data, read: read.data });
  } catch (e) { next(e); }
});

userRouter.post("/history/watch", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const body = z.object({
      provider: z.string().min(1), contentId: z.string().min(1), episodeId: z.string().min(1),
      contentTitle: z.string().optional(), episodeTitle: z.string().optional(), coverUrl: z.string().url().optional(),
      positionSeconds: z.number().int().min(0), durationSeconds: z.number().int().min(0).default(0)
    }).parse(req.body);
    const { data, error } = await ctx.supabase.from("watch_history").upsert({
      user_id: ctx.userId, provider: body.provider, content_id: body.contentId, episode_id: body.episodeId,
      content_title: body.contentTitle, episode_title: body.episodeTitle, cover_url: body.coverUrl,
      position_seconds: body.positionSeconds, duration_seconds: body.durationSeconds, updated_at: new Date().toISOString()
    }, { onConflict: "user_id,provider,content_id,episode_id" }).select().single();
    if (error) throw error;
    res.json({ item: data });
  } catch (e) { next(e); }
});

userRouter.post("/history/read", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const body = z.object({
      provider: z.string().min(1), contentId: z.string().min(1), chapterId: z.string().min(1),
      contentTitle: z.string().optional(), chapterTitle: z.string().optional(), coverUrl: z.string().url().optional(),
      pageNumber: z.number().int().min(1)
    }).parse(req.body);
    const { data, error } = await ctx.supabase.from("read_history").upsert({
      user_id: ctx.userId, provider: body.provider, content_id: body.contentId, chapter_id: body.chapterId,
      content_title: body.contentTitle, chapter_title: body.chapterTitle, cover_url: body.coverUrl,
      page_number: body.pageNumber, updated_at: new Date().toISOString()
    }, { onConflict: "user_id,provider,content_id,chapter_id" }).select().single();
    if (error) throw error;
    res.json({ item: data });
  } catch (e) { next(e); }
});

userRouter.get("/settings", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const { data, error } = await ctx.supabase.from("user_settings").select("*").eq("user_id", ctx.userId).maybeSingle();
    if (error) throw error;
    res.json({ settings: data || { theme: "dark", autoplay: false } });
  } catch (e) { next(e); }
});

userRouter.put("/settings", async (req, res, next) => {
  try {
    const ctx = dbContext(req, res); if (!ctx) return;
    const body = z.object({
      theme: z.enum(["dark", "light", "system"]).default("dark"),
      autoplay: z.boolean().default(false),
      preferredQuality: z.string().optional()
    }).parse(req.body);
    const { data, error } = await ctx.supabase.from("user_settings").upsert({
      user_id: ctx.userId, theme: body.theme, autoplay: body.autoplay,
      preferred_quality: body.preferredQuality, updated_at: new Date().toISOString()
    }, { onConflict: "user_id" }).select().single();
    if (error) throw error;
    res.json({ settings: data });
  } catch (e) { next(e); }
});
