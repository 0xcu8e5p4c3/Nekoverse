# NekoVerse API Decisions

## MVP provider assignment

- Anime: Animekompi
- Donghua: Donghub
- Comics: Sanka Comic routes are listed in `API_ENDPOINT_INVENTORY.md`. Comic catalogs are enabled by default. Approved hosts restrict the images rendered in the reader.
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

Comic lists and chapter images are requested through documented Sanka routes. A chapter must belong to the requested title. The reader uses ordered image URLs served by configured HTTPS hosts.

Streaming classification uses provider-declared MIME where available and URL paths as a fallback. Browser playback can still fail due to source restrictions. Only explicitly allowed iframe hosts can embed. External pages are opened in the browser.
