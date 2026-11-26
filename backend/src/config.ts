import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

const candidateEnvPaths = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(__dirname, "../../.env")
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  SANKA_BASE_URL: z.string().url().default("https://www.sankavollerei.web.id"),
  SANKA_TIMEOUT_MS: z.coerce.number().default(12000),
  SANKA_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(30).default(30),
  SANKA_CACHE_TTL_SECONDS: z.coerce.number().default(120),
  BOT_TOKEN: optionalString,
  BOT_USERNAME: optionalString,
  WEB_APP_URL: optionalUrl,
  WEB_APP_SHORT_NAME: optionalString,
  WEBHOOK_URL: optionalUrl,
  WEBHOOK_SECRET: optionalString,
  TELEGRAM_INIT_DATA_MAX_AGE_SECONDS: z.coerce.number().default(86400),
  DEV_AUTH_BYPASS: z.string().transform(v => v === "true").default("false"),
  SUPABASE_URL: optionalUrl,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  SANKA_COMIC_IMAGE_HOSTS: z.string().default(""),
  MEDIA_PAGE_RULES: z.string().default("{}"),
  ALLOWED_EMBED_HOSTS: z.string().default(""),
  ADMIN_TELEGRAM_IDS: z.string().default("9083211680")
});

export const config = schema.parse(process.env);
export const allowedEmbedHosts = config.ALLOWED_EMBED_HOSTS
  .split(",")
  .map(v => v.trim().toLowerCase())
  .filter(Boolean);
export const adminTelegramIds = config.ADMIN_TELEGRAM_IDS
  .split(",")
  .map(v => Number(v.trim()))
  .filter(n => Number.isFinite(n) && n > 0);
