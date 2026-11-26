# NekoVerse API Decisions

## MVP provider assignment

- Anime: Animekompi
- Donghua: Donghub
- Comic: not enabled until the Comic API endpoint reference and sample payloads are supplied.
- Otakudesu and Samehadaku: deferred fallback candidates, not wired into this build.

## Animekompi endpoints selected

- `GET /anime/animekompi/home`
- `GET /anime/animekompi/terbaru?page=1`
- `GET /anime/animekompi/schedule`
- `GET /anime/animekompi/search?q=...&page=1`
- `GET /anime/animekompi/filterlist`
- `GET /anime/animekompi/filter?...`
- `GET /anime/animekompi/genres`
- `GET /anime/animekompi/detail/:slug`
- `GET /anime/animekompi/episode/:slug`
- `GET /anime/animekompi/episode/:slug/mirrors`

## Donghub endpoints selected

- `GET /anime/donghub/home?page=1`
- `GET /anime/donghub/latest?page=1`
- `GET /anime/donghub/popular?page=1`
- `GET /anime/donghub/schedule`
- `GET /anime/donghub/search/:query`
- `GET /anime/donghub/genre/:slug`
- `GET /anime/donghub/detail/:slug`
- `GET /anime/donghub/episode/:slug`

## Important limitations

The supplied `API_REFERENCE.md` lists endpoint paths and their purpose, but does not include actual JSON response examples. Normalization uses common field aliases and must be adjusted after capturing real payloads. The documented API rate limit has conflicting values (45 requests/minute in visible docs and 100 in metadata); the client therefore uses a configurable 30 requests/minute default.

No undocumented Comic endpoint is called. The Comic Reader UI component is present for future integration, but `/api/comics` returns an explicit not-configured response.

Streaming source classification is heuristic. MP4/HLS URLs are used directly only when returned as HTTPS URLs. Iframes are playable only when their host is explicitly listed in `ALLOWED_EMBED_HOSTS`. External pages and unresolved API endpoints are not scraped or proxied.
