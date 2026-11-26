import { NextFunction, Request, Response } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { adminTelegramIds, config } from "../config";
import { getSupabase } from "../db/supabase";
import { TelegramUser } from "../types";

declare global {
  namespace Express {
    interface Request {
      telegramUser?: TelegramUser;
    }
  }
}

function verifyInitData(initData: string): Record<string, string> {
  if (!config.BOT_TOKEN) throw new Error("BOT_TOKEN is not configured.");
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) throw new Error("Telegram initData hash is missing.");

  const entries = [...params.entries()].filter(([key]) => key !== "hash").sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([key, value]) => `${key}=${value}`).join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(config.BOT_TOKEN).digest();
  const calculated = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const a = Buffer.from(calculated, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Telegram initData signature is invalid.");
  }

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate)) throw new Error("Telegram auth_date is invalid.");
  const age = Math.floor(Date.now() / 1000) - authDate;
  if (age < -60 || age > config.TELEGRAM_INIT_DATA_MAX_AGE_SECONDS) {
    throw new Error("Telegram initData has expired.");
  }

  return Object.fromEntries(params.entries());
}

async function attachDbUser(user: TelegramUser): Promise<TelegramUser> {
  const supabase = getSupabase();
  if (!supabase) return user;

  const { data, error } = await supabase
    .from("users")
    .upsert({
      telegram_id: user.telegramId,
      username: user.username,
      first_name: user.firstName,
      last_name: user.lastName,
      language_code: user.languageCode,
      updated_at: new Date().toISOString()
    }, { onConflict: "telegram_id" })
    .select("id")
    .single();

  if (error) throw new Error(error.message || "Supabase user upsert failed.");
  return { ...user, dbId: data.id };
}

export async function requireTelegramAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const initData = String(req.headers["x-telegram-init-data"] || req.headers.authorization?.replace(/^Bearer\s+/i, "") || "");

    if (!initData && config.NODE_ENV !== "production" && config.DEV_AUTH_BYPASS) {
      req.telegramUser = await attachDbUser({ telegramId: 999000001, firstName: "Local Developer" });
      return next();
    }

    const fields = verifyInitData(initData);
    const userJson = fields.user;
    if (!userJson) throw new Error("Telegram user payload is missing.");
    const telegram = JSON.parse(userJson);

    const user: TelegramUser = {
      telegramId: Number(telegram.id),
      username: telegram.username,
      firstName: telegram.first_name,
      lastName: telegram.last_name,
      languageCode: telegram.language_code
    };

    if (!Number.isFinite(user.telegramId)) throw new Error("Telegram user ID is invalid.");

    req.telegramUser = await attachDbUser(user);
    next();
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : (typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : "Unauthorized");
    res.status(401).json({ error: message });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const telegramId = req.telegramUser?.telegramId;
  if (!telegramId || !adminTelegramIds.includes(telegramId)) {
    return res.status(403).json({ error: "Forbidden: Admin access is restricted." });
  }
  next();
}
