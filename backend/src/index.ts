import express from "express";
import path from "node:path";
import fs from "node:fs";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { config } from "./config";
import { catalogRouter, categoryRouter, providerRouter } from "./routes/catalog";
import { episodeRouter, videoResolverRouter } from "./routes/episodes";
import { comicRouter, comicResolverRouter } from "./routes/comics";
import { userRouter } from "./routes/user";
import { diagnosticsRouter } from "./routes/diagnostics";
import { adminRouter } from "./routes/admin";
import { requireTelegramAuth } from "./middleware/auth";
import { createTelegramBot } from "./bot";

const app = express();

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
const allowedOrigin = config.WEB_APP_URL ? new URL(config.WEB_APP_URL).origin : undefined;
app.use(cors({
  origin: config.NODE_ENV === "production" ? allowedOrigin : true,
  credentials: false
}));
app.use(express.json({ limit: "256kb" }));

const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false
});
app.use("/api", apiLimiter);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, app: "NekoVerse", environment: config.NODE_ENV, timestamp: new Date().toISOString() });
});

app.post("/api/auth/telegram", requireTelegramAuth, (req, res) => {
  res.json({ user: req.telegramUser });
});

app.use("/api/catalog", catalogRouter);
for (const type of ["anime", "donghua", "manga", "manhwa", "manhua"] as const) {
  app.use(`/api/${type}`, categoryRouter(type));
}
app.use("/api/episodes", episodeRouter);
app.use("/api/media/video", videoResolverRouter);
app.use("/api/comics", comicRouter);
app.use("/api/media/comic", comicResolverRouter);
app.use("/api/user", userRouter);
app.use("/api/diagnostics", diagnosticsRouter);
app.use("/api/providers/diagnostics", diagnosticsRouter);
app.use("/api/providers", providerRouter);
app.use("/api/admin", adminRouter);

app.post("/telegram/webhook", async (req, res) => {
  if (config.WEBHOOK_SECRET) {
    const secret = req.header("x-telegram-bot-api-secret-token");
    if (secret !== config.WEBHOOK_SECRET) return res.sendStatus(401);
  }
  if (!bot) return res.sendStatus(503);
  try {
    await bot.handleUpdate(req.body);
    res.sendStatus(200);
  } catch (error) {
    console.error("Webhook update failed:", error);
    res.sendStatus(500);
  }
});

const rootDir = path.resolve(__dirname, "../../");
const frontendDist = path.join(rootDir, "frontend", "dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/telegram")) return next();
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Request error:", err);
  const status = [404, 501].includes(err?.statusCode) ? err.statusCode : err?.name === "ZodError" ? 400 : 502;
  res.status(status).json({
    error: status === 501 || status === 404
      ? String(err?.message || "Provider integration is not available yet.")
      : status === 400
        ? "Invalid request parameters."
        : "Upstream provider request failed.",
    detail: config.NODE_ENV === "development" ? String(err?.message || err) : undefined
  });
});

const bot = createTelegramBot();

async function start() {
  const server = app.listen(config.PORT, () => {
    const address = server.address();
    console.log(`NekoVerse server listening on ${typeof address === "object" ? address?.port : address}`);
  });

  if (bot) {
    try {
      await bot.api.setMyCommands([
        { command: "start", description: "Start NekoVerse" },
        { command: "app", description: "Open NekoVerse Mini App" },
        { command: "search", description: "Search anime" },
        { command: "help", description: "Show help" }
      ]);

      if (config.WEBHOOK_URL) {
        const webhookUrl = `${config.WEBHOOK_URL.replace(/\/+$/, "")}/telegram/webhook`;
        await bot.api.setWebhook(webhookUrl, config.WEBHOOK_SECRET ? { secret_token: config.WEBHOOK_SECRET } : {});
        console.log("Telegram webhook configured.");
      } else if (config.NODE_ENV !== "production") {
        bot.start();
        console.log("Telegram bot started in long-polling mode.");
      } else {
        console.warn("BOT_TOKEN is set but WEBHOOK_URL is empty in production; bot polling is disabled.");
      }
    } catch (error) {
      console.error("Could not initialize Telegram bot:", error);
    }
  } else {
    console.warn("BOT_TOKEN is empty. Telegram bot is disabled.");
  }
}

start();
