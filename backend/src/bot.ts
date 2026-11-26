import { Bot, Keyboard, InlineKeyboard } from "grammy";
import { adminTelegramIds, config } from "./config";
import { animekompi, donghub } from "./providers/sanka";
import { getDiagnostics } from "./diagnostics/tracker";
import { ContentType } from "./types";

function httpsWebAppUrl(): string | undefined {
  return config.WEB_APP_URL?.startsWith("https://") ? config.WEB_APP_URL : undefined;
}

function miniAppDeepLink(slug: string): string | undefined {
  if (!config.BOT_USERNAME || !config.WEB_APP_SHORT_NAME) return undefined;
  return `https://t.me/${config.BOT_USERNAME}/${config.WEB_APP_SHORT_NAME}?startapp=${encodeURIComponent(slug)}`;
}

export function createTelegramBot() {
  if (!config.BOT_TOKEN) return null;
  const bot = new Bot(config.BOT_TOKEN);

  bot.command("start", async ctx => {
    const webAppUrl = httpsWebAppUrl();
    const keyboard = webAppUrl
      ? new Keyboard().webApp("Open NekoVerse", webAppUrl).resized()
      : undefined;

    await ctx.reply(
      "Welcome to NekoVerse! 🍥\n\nCari anime dan donghua, buka Mini App untuk melihat detail dan episode." +
        (webAppUrl ? "" : "\n\n(Info dev: WEB_APP_URL belum HTTPS, tombol Mini App dinonaktifkan sementara.)"),
      keyboard ? { reply_markup: keyboard } : {}
    );
  });

  bot.command("app", async ctx => {
    const webAppUrl = httpsWebAppUrl();
    if (!webAppUrl) {
      return ctx.reply("Mini App URL belum menggunakan HTTPS. Atur WEB_APP_URL ke URL HTTPS (mis. tunnel cloudflared/ngrok) agar bisa dibuka dari Telegram.");
    }
    await ctx.reply("Buka NekoVerse:", {
      reply_markup: new InlineKeyboard().webApp("Open NekoVerse", webAppUrl)
    });
  });

  bot.command("search", async ctx => {
    const query = String(ctx.match || "").trim();
    if (!query) return ctx.reply("Gunakan: /search judul anime atau /search donghua: judul");

    try {
      const lower = query.toLowerCase();
      let mode: ContentType = "anime";
      let searchTerm = query;

      for (const prefix of ["donghua:", "manga:", "manhwa:", "manhua:"] as const) {
        if (lower.startsWith(prefix)) {
          mode = prefix.slice(0, -1) as ContentType;
          searchTerm = query.slice(prefix.length).trim();
          break;
        }
      }

      if (!searchTerm) return ctx.reply("Masukkan kata kunci pencarian setelah prefix kategori.");

      if (mode === "manga" || mode === "manhwa" || mode === "manhua") {
        return ctx.reply(`Pencarian ${mode} belum tersedia karena API provider ${mode} belum terintegrasi.`);
      }

      const results = mode === "donghua" ? await donghub.search(searchTerm) : await animekompi.search(searchTerm, 1);
      if (!results.length) return ctx.reply(`Tidak ada hasil untuk: ${searchTerm}`);

      const keyboard = new InlineKeyboard();
      results.slice(0, 5).forEach((item, index) => {
        const link = miniAppDeepLink(`${mode}_${item.providerId}`);
        if (link) keyboard.url(`${index + 1}. ${item.title}`.slice(0, 60), link).row();
      });

      const lines = results.slice(0, 5).map((item, i) => `${i + 1}. ${item.title}`).join("\n");
      const message = `Hasil pencarian "${searchTerm}" (${mode}):\n\n${lines}\n\nBuka Mini App untuk melihat detail.`;
      const webAppUrl = httpsWebAppUrl();
      if (keyboard.inline_keyboard.length) await ctx.reply(message, { reply_markup: keyboard });
      else await ctx.reply(message, webAppUrl ? {
        reply_markup: new InlineKeyboard().webApp("Open NekoVerse", webAppUrl)
      } : {});
    } catch {
      await ctx.reply("Pencarian sedang bermasalah. Silakan coba lagi melalui Mini App.");
    }
  });

  bot.command("help", async ctx => {
    await ctx.reply(
      "Perintah NekoVerse:\n/start - Mulai bot\n/app - Buka Mini App\n/search <judul> - Cari anime\n/search donghua: <judul> - Cari donghua\n/help - Bantuan"
    );
  });

  bot.command("admin", async ctx => {
    const userId = ctx.from?.id;
    if (!userId || !adminTelegramIds.includes(userId)) {
      return ctx.reply("Akses ditolak. Perintah ini hanya untuk admin.");
    }
    const summary = getDiagnostics().summary;
    const lines = summary.length
      ? summary.map(s => `• ${s.provider} ${s.endpoint} → ${s.status} (${s.httpStatus ?? "-"}, ${s.responseTimeMs}ms)`).join("\n")
      : "Belum ada aktivitas endpoint yang tercatat sejak server dimulai.";
    const webAppUrl = httpsWebAppUrl();
    const adminUrl = webAppUrl ? `${webAppUrl.replace(/\/+$/, "")}/admin` : undefined;
    await ctx.reply(
      `Admin Monitor (${userId})\nUptime: ${Math.floor(process.uptime())}s\n\nEndpoint:\n${lines}`.slice(0, 4000),
      adminUrl ? { reply_markup: new InlineKeyboard().webApp("Buka Admin Dashboard", adminUrl) } : {}
    );
  });

  bot.catch(err => {
    console.error("Telegram bot error:", err);
  });

  return bot;
}
