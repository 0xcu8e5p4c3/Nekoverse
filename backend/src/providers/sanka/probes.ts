import { sankaClient } from "./client";

export const probes = {
  "animekompi:home": "/anime/animekompi/home",
  "animekompi:latest": "/anime/animekompi/terbaru",
  "animekompi:schedule": "/anime/animekompi/schedule",
  "animekompi:genres": "/anime/animekompi/genres",
  "donghub:home": "/anime/donghub/home",
  "donghub:latest": "/anime/donghub/latest",
  "donghub:popular": "/anime/donghub/popular",
  "donghub:schedule": "/anime/donghub/schedule"
};

export function probeNames() {
  return Object.keys(probes);
}

export async function probeEndpoint(name: unknown) {
  if (typeof name !== "string" || !Object.hasOwn(probes, name)) return undefined;
  const started = Date.now();
  const path = probes[name as keyof typeof probes];
  const params = /:(latest|popular)$|^donghub:home$/.test(name) ? { page: 1 } : {};
  try {
    await sankaClient.get(path, params, 0, true);
    return { name, ok: true, ms: Date.now() - started };
  } catch (error) {
    return { name, ok: false, ms: Date.now() - started, error: error instanceof Error ? error.message : "Request failed." };
  }
}
