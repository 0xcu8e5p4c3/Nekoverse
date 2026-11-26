import { lookup } from "node:dns";
import { request } from "node:https";
import { load } from "cheerio";
import ipaddr from "ipaddr.js";
import { LRUCache } from "lru-cache";
import { z } from "zod";
import { config } from "../config";

const rulesSchema = z.record(z.string().regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)+$/), z.object({
  comic: z.string().min(1).max(300).optional(),
  video: z.string().min(1).max(300).optional(),
  mediaHosts: z.array(z.string().regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)+$/)).max(20).default([])
}));
const rules = rulesSchema.parse(JSON.parse(config.MEDIA_PAGE_RULES));
type Rule = z.infer<typeof rulesSchema>[string];
type Kind = "comic" | "video";

const komikuChapter = /^\/[\w.-]+-chapter-[\w.-]+\/$/;
export const komikuChapterMediaHost = "img.komiku.org";
const komikuRule: Rule = { comic: "#Baca_Komik img.klazy[data-src]", mediaHosts: [komikuChapterMediaHost] };

const starts: number[] = [];
const cache = new LRUCache<string, string[]>({ max: 200, ttl: 60_000 });
const pending = new Map<string, Promise<string[]>>();
const maximumBytes = 1024 * 1024;

export function safeHttpsUrl(raw: string, base?: URL) {
  try {
    const url = new URL(raw, base);
    if (url.protocol !== "https:" || url.port || url.username || url.password || ipaddr.isValid(url.hostname.replace(/^\[|\]$/g, ""))) return undefined;
    if (!url.hostname.includes(".") || /\.(?:localhost|local|internal|test|invalid|onion)\.?$/i.test(url.hostname)) return undefined;
    url.hash = "";
    return url;
  } catch {
    return undefined;
  }
}

export function isPublicAddress(address: string) {
  return ipaddr.isValid(address) && ipaddr.process(address).range() === "unicast";
}

function readHtml(url: URL, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = request(url, {
      agent: false,
      family: 4,
      signal,
      headers: { Accept: "text/html", "User-Agent": "NekoVerse/0.1" },
      lookup(hostname, _options, callback) {
        lookup(hostname, { family: 4, all: true }, (error, addresses) => {
          if (error || addresses.length === 0 || addresses.some(item => !isPublicAddress(item.address))) {
            callback(error ?? new Error("Source page DNS is not public."), "", 4);
            return;
          }
          callback(null, addresses[0].address, 4);
        });
      }
    }, response => {
      const contentType = String(response.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      if (response.statusCode !== 200 || contentType !== "text/html" || Number(response.headers["content-length"]) > maximumBytes) {
        response.destroy();
        reject(new Error("Source page is unavailable or is not HTML."));
        return;
      }
      const chunks: Buffer[] = [];
      let bytes = 0;
      response.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > maximumBytes) {
          response.destroy(new Error("Source page exceeded the size limit."));
        } else chunks.push(chunk);
      });
      response.on("error", reject);
      response.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    });
    req.on("error", reject);
    req.end();
  });
}

export function extractPageMedia(html: string, page: URL, selector: string, mediaHosts: string[], kind: Kind) {
  const $ = load(html);
  const hosts = new Set([page.hostname, ...mediaHosts]);
  const urls = new Set<string>();
  $(selector).slice(0, kind === "comic" ? 500 : 10).each((_, element) => {
    const node = $(element);
    const tag = node.prop("tagName")?.toLowerCase();
    if (kind === "comic" ? tag !== "img" : tag !== "video" && tag !== "source") return;
    const fields = kind === "comic"
      ? [node.attr("data-src"), node.attr("data-lazy-src"), node.attr("data-original"), node.attr("src")]
      : [node.attr("src")];
    for (const value of fields) {
      if (!value) continue;
      const url = safeHttpsUrl(value, page);
      if (!url || !hosts.has(url.hostname)) continue;
      if (kind === "video" && !/\.(?:mp4|m4v|m3u8)$/i.test(url.pathname)) continue;
      urls.add(url.href);
      break;
    }
  });
  return [...urls];
}

export async function resolveSourcePage(raw: string, kind: Kind): Promise<string[]> {
  const url = safeHttpsUrl(raw);
  if (!url) return [];
  const rule = Object.hasOwn(rules, url.hostname)
    ? rules[url.hostname]
    : kind === "comic" && url.hostname === "komiku.org" && komikuChapter.test(url.pathname) ? komikuRule : undefined;
  const selector = rule?.[kind];
  if (!rule || !selector) return [];
  const key = `${kind}:${url.href}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const active = pending.get(key);
  if (active) return active;
  const now = Date.now();
  while (starts.length && now - starts[0] >= 60_000) starts.shift();
  if (pending.size >= 2 || starts.length >= 20) return [];
  starts.push(now);

  const signal = AbortSignal.timeout(4500);
  const task = (async () => {
    try {
      const html = await readHtml(url, signal);
      const urls = extractPageMedia(html, url, selector, rule.mediaHosts, kind);
      cache.set(key, urls);
      return urls;
    } catch {
      cache.set(key, []);
      return [];
    }
  })();
  pending.set(key, task);
  try {
    return await task;
  } finally {
    pending.delete(key);
  }
}
