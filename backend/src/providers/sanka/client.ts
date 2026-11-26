import { LRUCache } from "lru-cache";
import { config } from "../../config";
import { sankaQueue } from "./rate-queue";
import { classifyStatus, recordDiagnostic } from "../../diagnostics/tracker";

const cache = new LRUCache<string, {}>({
  max: 300,
  ttl: config.SANKA_CACHE_TTL_SECONDS * 1000
});

const inFlight = new Map<string, Promise<unknown>>();

type QueryValue = string | number | boolean | string[] | undefined;

export class SankaClient {
  private baseUrl = config.SANKA_BASE_URL.replace(/\/+$/, "");

  async get<T = unknown>(
    path: string,
    params: Record<string, QueryValue> = {},
    cacheSeconds = config.SANKA_CACHE_TTL_SECONDS
  ): Promise<T> {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Provider path must be a relative API path.");
    }

    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) value.forEach(v => url.searchParams.append(key, v));
      else url.searchParams.set(key, String(value));
    }

    const key = url.toString();
    const cached = cache.get(key);
    if (cached !== undefined) return cached as T;

    const existing = inFlight.get(key);
    if (existing) return existing as Promise<T>;

    const providerName = path.split("/").filter(Boolean)[1] || "sanka";
    const request = sankaQueue.add(async () => {
      let lastError: unknown;
      let attempts = 0;
      for (let attempt = 0; attempt < 2; attempt++) {
        attempts = attempt + 1;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), config.SANKA_TIMEOUT_MS);
        const startedAt = Date.now();
        try {
          const response = await fetch(url, {
            method: "GET",
            headers: { Accept: "application/json", "User-Agent": "NekoVerse-MVP/0.1" },
            signal: controller.signal
          });
          const ms = Date.now() - startedAt;
          const ct = response.headers.get("content-type");

          if (response.status === 429 || response.status >= 500) {
            recordDiagnostic({
              provider: providerName,
              endpoint: path,
              httpStatus: response.status,
              contentType: ct,
              responseTimeMs: ms,
              errorMessage: `HTTP ${response.status}`,
              timestamp: new Date().toISOString(),
              attempts,
              status: classifyStatus(response.status, ct, ms)
            });
            const retryAfter = Number(response.headers.get("retry-after") || "1");
            if (attempt === 0) {
              await new Promise(resolve => setTimeout(resolve, Math.min(retryAfter * 1000, 3000)));
              continue;
            }
          }

          if (!response.ok) {
            recordDiagnostic({
              provider: providerName,
              endpoint: path,
              httpStatus: response.status,
              contentType: ct,
              responseTimeMs: ms,
              errorMessage: `HTTP ${response.status}`,
              timestamp: new Date().toISOString(),
              attempts,
              status: classifyStatus(response.status, ct, ms)
            });
            throw new Error(`Sanka API returned ${response.status} for ${path}`);
          }

          const data = await response.json() as T;
          recordDiagnostic({
            provider: providerName,
            endpoint: path,
            httpStatus: response.status,
            contentType: ct,
            responseTimeMs: ms,
            timestamp: new Date().toISOString(),
            attempts,
            status: classifyStatus(response.status, ct, ms)
          });
          if (data !== null && data !== undefined) {
            cache.set(key, data as {}, { ttl: cacheSeconds * 1000 });
          }
          return data;
        } catch (error) {
          lastError = error;
          const ms = Date.now() - startedAt;
          const errMsg = error instanceof Error ? error.message : "Request failed";
          if (attempt === 1 || !String(errMsg).includes("Sanka API returned")) {
            recordDiagnostic({
              provider: providerName,
              endpoint: path,
              httpStatus: null,
              contentType: null,
              responseTimeMs: ms,
              errorMessage: errMsg,
              timestamp: new Date().toISOString(),
              attempts,
              status: classifyStatus(null, null, ms, errMsg)
            });
          }
          if (attempt === 0) continue;
        } finally {
          clearTimeout(timer);
        }
      }
      throw lastError instanceof Error ? lastError : new Error("Sanka API request failed.");
    }) as Promise<T>;

    inFlight.set(key, request);
    try {
      return await request;
    } finally {
      inFlight.delete(key);
    }
  }
}

export const sankaClient = new SankaClient();
