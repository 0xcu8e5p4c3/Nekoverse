import { LRUCache } from "lru-cache";
import { setTimeout as delay } from "node:timers/promises";
import { config } from "../../config";
import { sankaQueue } from "./rate-queue";
import { classifyStatus, recordDiagnostic } from "../../diagnostics/tracker";

const cache = new LRUCache<string, object>({ max: 300 });
const inFlight = new Map<string, Promise<unknown>>();
const baseUrl = new URL(config.SANKA_BASE_URL);
let retryAfterUntil = 0;
const providerFailures = new Map<string, { count: number; openUntil: number }>();

type QueryValue = string | number | boolean | string[] | undefined;

async function readJson(response: Response): Promise<unknown> {
  const maximumBytes = 2 * 1024 * 1024;
  if (!response.body) throw new Error("Empty provider response.");
  if (Number(response.headers.get("content-length")) > maximumBytes) {
    await response.body.cancel();
    throw new Error("Provider response exceeded the size limit.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maximumBytes) {
        await reader.cancel();
        throw new Error("Provider response exceeded the size limit.");
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export class SankaClient {
  async get<T = unknown>(
    path: string,
    params: Record<string, QueryValue> = {},
    cacheSeconds = config.SANKA_CACHE_TTL_SECONDS,
    fresh = false
  ): Promise<T> {
    const url = new URL(path, baseUrl);
    if (!path.startsWith("/") || url.origin !== baseUrl.origin || !/^\/(anime|comic)\//.test(url.pathname)) {
      throw new Error("Provider path must be a relative API path.");
    }
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === "") continue;
      if (Array.isArray(value)) value.forEach(item => url.searchParams.append(key, item));
      else url.searchParams.set(key, String(value));
    }

    const key = url.toString();
    const cached = fresh ? undefined : cache.get(key);
    if (cached !== undefined) return cached as T;
    const existing = inFlight.get(key);
    if (existing) return existing as Promise<T>;

    const request = this.fetchJson(url, path, cacheSeconds);
    inFlight.set(key, request);
    try {
      return await request as T;
    } finally {
      inFlight.delete(key);
    }
  }

  private async fetchJson(url: URL, path: string, cacheSeconds: number): Promise<object> {
    const segment = path.split("/")[2];
    const provider = path.startsWith("/comic/") && ["type", "populer", "search", "comic", "chapter"].includes(segment)
      ? "comic"
      : segment;
    for (let attempts = 1; ; attempts++) {
      const result = await sankaQueue.add(async () => {
        if (Date.now() < retryAfterUntil) throw new Error("Sanka API rate limit cooldown is active.");
        const previousFailure = providerFailures.get(provider);
        if (previousFailure && Date.now() < previousFailure.openUntil) {
          throw new Error(`Circuit breaker for ${provider} is open.`);
        }
        const startedAt = Date.now();
        let httpStatus: number | null = null;
        let contentType: string | null = null;
        let data: object | undefined;
        let errorMessage: string | undefined;
        try {
          const response = await fetch(url, {
            headers: { Accept: "application/json", "User-Agent": "NekoVerse/0.1" },
            redirect: "error",
            signal: AbortSignal.timeout(config.SANKA_TIMEOUT_MS)
          });
          httpStatus = response.status;
          contentType = response.headers.get("content-type");
          if (response.status === 429) {
            const header = response.headers.get("retry-after");
            const seconds = header !== null && /^\d+$/.test(header) ? Number(header) * 1000 : NaN;
            const wait = Number.isFinite(seconds) ? seconds : header ? Date.parse(header) - Date.now() : NaN;
            retryAfterUntil = Math.max(retryAfterUntil, Date.now() + (wait > 0 ? wait : 60_000));
          }
          if (!response.ok || !contentType?.toLowerCase().includes("json")) {
            await response.body?.cancel();
            throw new Error(!response.ok ? `Sanka API returned HTTP ${response.status}` : "Expected JSON response.");
          }
          const payload: unknown = await readJson(response);
          if (!payload || typeof payload !== "object" ||
              (!Array.isArray(payload) && ("success" in payload && payload.success === false ||
                "status" in payload && payload.status === false ||
                "error" in payload && Boolean(payload.error)))) {
            throw new Error("Invalid JSON payload.");
          }
          data = payload;
        } catch (error) {
          errorMessage = error instanceof Error ? error.message : "Request failed.";
        }

        const responseTimeMs = Date.now() - startedAt;
        if (data) {
          providerFailures.delete(provider);
        } else if (httpStatus === null || httpStatus >= 500 || httpStatus === 403) {
          const currentFailure = providerFailures.get(provider);
          const count = currentFailure?.openUntil && currentFailure.openUntil <= Date.now()
            ? 1
            : (currentFailure?.count ?? 0) + 1;
          providerFailures.set(provider, { count, openUntil: count >= 3 ? Date.now() + 30_000 : 0 });
        }
        recordDiagnostic({
          provider,
          endpoint: path,
          httpStatus,
          contentType,
          responseTimeMs,
          errorMessage,
          timestamp: new Date().toISOString(),
          attempts,
          status: classifyStatus(httpStatus, contentType, responseTimeMs, errorMessage)
        });
        return { data, errorMessage, httpStatus };
      });
      if (result.data) {
        if (cacheSeconds > 0) cache.set(url.href, result.data, { ttl: cacheSeconds * 1000 });
        return result.data;
      }
      if (attempts >= 2 || (result.httpStatus !== null && result.httpStatus < 500)) {
        throw new Error(result.errorMessage || "Sanka API request failed.");
      }
      await delay(500 * 2 ** (attempts - 1));
    }
  }
}

export const sankaClient = new SankaClient();
