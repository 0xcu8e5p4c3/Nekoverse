const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const http = require("node:http");
const path = require("node:path");
const { test } = require("node:test");

test("video and comic routes isolate upstream failures and categories", { timeout: 20_000 }, async t => {
  const requests = [];
  const fixtures = {
    "/anime/animekompi/episode/demo": {
      title: "Episode 1",
      previous: { slug: "previous" },
      sources: [
        { url: "https://video.example/stream", mimeType: "application/vnd.apple.mpegurl", name: "HLS" },
        { iframe: "https://embed.example/player", name: "Embed" }
      ],
      downloads: { "720p": "https://video.example/download.mp4" },
      cover: "https://images.example/cover.jpg"
    },
    "/anime/animekompi/detail/sample": { slug: "sample", title: "Sample",
      poster: "https://v10.animekompi.sbs/api/img/covers/sample.jpg" },
    "/anime/animekompi/episode/typed/mirrors": { mirrors: [
      { serverName: "Pixel HD", embedUrl: "https://v10.animekompi.sbs/api/episodes/stream/test", embedType: "mp4" },
      { serverName: "Embed", embedUrl: "https://embed.example/video", embedType: "embed" }
    ] },
    "/anime/animekompi/episode/mirror-only/mirrors": { mirrors: [{ url: "https://video.example/rescue.mp4", name: "Mirror" }] },
    "/comic/type/manhwa?page=1": {
      comics: [{ slug: "book", title: "Book", type: "manhwa" }, { slug: "other", title: "Other", type: "manga" }]
    },
    "/comic/type/manga?page=1": { status: false, message: "upstream error" },
    "/comic/bacakomik/only/manga?page=1": { comics: [{ slug: "backup-title", title: "Backup Title", type: "manga" }] },
    "/comic/bacakomik/detail/backup-title": {
      manga: { slug: "backup-title", title: "Backup Title", type: "manga" },
      chapters: [{ slug: "baca-part", title: "Chapter 4" }]
    },
    "/comic/comic/page-only": {
      comic: { slug: "page-only", title: "Page Only", type: "manhua" },
      chapters: [{ slug: "page-part", title: "Special" }]
    },
    "/comic/chapter/page-part": { chapter_url: "https://reader.example/chapter/page-part" },
    "/comic/softkomik/type/manhua?page=1": [{ title: "Soft Title", slug: "soft-title", type: "manhua" }],
    "/comic/softkomik/detail/soft-title": { chapters: [{ title: "Chapter 003", chapter: "003", slug: "003" }] },
    "/comic/softkomik/chapter/soft-title/003": { images: ["https://psy1.komik.im/memberUploads/soft-title/003/page.webp"] },
    "/comic/bacakomik/chapter/baca-part": { images: ["https://images.example/fallback.webp"] },
    "/comic/comic/original-title": {
      comic: { slug: "original-title", title: "Backup Title", type: "manga" },
      chapters: [{ slug: "original-part", title: "Chapter 4" }]
    },
    "/comic/bacakomik/search/Backup%20Title": { comics: [
      { slug: "backup-title", title: "Backup Title", type: "manga" },
      { slug: "wrong-type", title: "Backup Title", type: "manhua" }
    ] },
    "/comic/search?q=book&page=1": {
      comics: [{ slug: "book", title: "Book", type: "manhwa" }, { slug: "unknown", title: "Unknown" }]
    },
    "/comic/comic/book": { comic: { slug: "book", title: "Book", type: "manhwa" }, chapters: [{ slug: "part", title: "Special" }] },
    "/comic/chapter/part": { images: ["https://images.example/1.webp", "https://denied.example/2.webp", "https://images.example/3.webp"] }
  };
  const upstream = http.createServer((req, res) => {
    requests.push(req.url);
    const data = fixtures[req.url];
    res.writeHead(data ? 200 : 404, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data ? ("status" in data ? data : { data }) : { error: "missing" }));
  }).listen(0, "127.0.0.1");
  t.after(() => upstream.close());
  await once(upstream, "listening");

  const child = spawn(process.execPath, [path.join(__dirname, "../dist/index.js")], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "0",
      BOT_TOKEN: "",
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      SANKA_BASE_URL: `http://127.0.0.1:${upstream.address().port}`,
      SANKA_COMIC_IMAGE_HOSTS: "images.example",
      ALLOWED_EMBED_HOSTS: "embed.example"
    },
    stdio: ["ignore", "pipe", "ignore"]
  });
  t.after(() => child.kill());
  const port = await new Promise((resolve, reject) => {
    let output = "";
    child.stdout.on("data", chunk => {
      output += chunk;
      const match = /NekoVerse server listening on (\d+)/.exec(output);
      if (match) resolve(match[1]);
    });
    child.once("error", reject);
    child.once("exit", code => reject(new Error(`Application exited with code ${code}`)));
  });
  const get = route => fetch(`http://127.0.0.1:${port}${route}`);

  const response = await get("/api/media/video/resolve?type=anime&slug=demo");
  assert.equal(response.status, 200);
  const video = await response.json();
  assert.deepEqual(video.unavailable, ["mirrors"]);
  assert.equal(video.episode.previousEpisode, "previous");
  assert.deepEqual(video.episode.sources.map(source => [source.type, source.playable]), [
    ["hls", true], ["iframe", true], ["download", false]
  ]);
  const anime = await (await get("/api/anime/detail/sample")).json();
  assert.equal(anime.content.cover, "https://v11.animekompi.sbs/api/img/covers/sample.jpg");
  const typed = await (await get("/api/media/video/resolve?type=anime&slug=typed")).json();
  assert.deepEqual(typed.episode.sources.map(source => [source.type, source.playable, source.serverName]), [
    ["mp4", true, "Pixel HD"], ["iframe", true, "Embed"]
  ]);
  const mirror = await (await get("/api/media/video/resolve?type=anime&slug=mirror-only")).json();
  assert.deepEqual(mirror.unavailable, ["episode"]);
  assert.equal(mirror.episode.sources[0].type, "mp4");
  assert.equal((await get("/api/media/video/resolve?type=anime&slug=https://video.example")).status, 400);

  const catalog = await (await get("/api/manhwa/home?type=manga")).json();
  assert.deepEqual(catalog.items.map(item => [item.providerId, item.type]), [["book", "manhwa"]]);
  const search = await (await get("/api/manhwa/search?query=book")).json();
  assert.deepEqual(search.items.map(item => item.providerId), ["book"]);
  assert.equal((await get("/api/media/comic/resolve?type=manga&slug=book&chapter=part")).status, 404);
  assert.equal((await get("/api/media/comic/resolve?type=manhwa&slug=book&chapter=unknown")).status, 404);
  const comic = await (await get("/api/media/comic/resolve?type=manhwa&slug=book&chapter=part")).json();
  assert.deepEqual(comic.pages, ["https://images.example/1.webp", null, "https://images.example/3.webp"]);
  assert.equal(comic.content.provider, "sanka-manhwa");
  assert.equal(requests.filter(url => url.startsWith("/comic/chapter/")).length, 1);

  const backupCatalog = await (await get("/api/manga/home")).json();
  assert.equal(backupCatalog.items[0].provider, "sanka-bacakomik-manga");
  const detail = await (await get("/api/manga/detail/backup-title?provider=sanka-bacakomik-manga")).json();
  assert.equal(detail.content.provider, "sanka-bacakomik-manga");
  assert.equal((await get("/api/manhua/detail/backup-title?provider=sanka-bacakomik-manga")).status, 404);
  const fallbackResponse = await get("/api/media/comic/resolve?type=manga&slug=original-title&chapter=original-part");
  assert.equal(fallbackResponse.status, 200);
  const fallback = await fallbackResponse.json();
  assert.equal(fallback.content.provider, "sanka-manga");
  assert.equal(fallback.chapter.providerEpisodeId, "original-part");
  assert.equal(fallback.readingProvider, "sanka-bacakomik-manga");
  assert.deepEqual(fallback.pages, ["https://images.example/fallback.webp"]);
  assert(!requests.some(url => url.includes("wrong-type")));
  const page = await (await get("/api/media/comic/resolve?type=manhua&slug=page-only&chapter=page-part")).json();
  assert.deepEqual(page.pages, []);
  assert.equal(page.sourcePage, "https://reader.example/chapter/page-part");

  const softCatalog = await (await get("/api/manhua/home")).json();
  assert.equal(softCatalog.items[0].provider, "sanka-softkomik-manhua");
  const soft = await (await get("/api/media/comic/resolve?type=manhua&slug=soft-title&chapter=003&provider=sanka-softkomik-manhua")).json();
  assert.equal(soft.content.title, "Soft Title");
  assert.deepEqual(soft.pages, ["https://psy1.komik.im/memberUploads/soft-title/003/page.webp"]);
});
