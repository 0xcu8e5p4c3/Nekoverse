# NekoVerse MVP

Telegram Bot + Telegram Mini App untuk katalog anime/donghua dan uji coba pemutaran media.

## Status implementasi

- **Anime provider:** Animekompi (endpoint sesuai `API_REFERENCE.md` yang diberikan).
- **Donghua provider:** Donghub (endpoint sesuai `API_REFERENCE.md` yang diberikan).
- **Streaming:** resolver generik untuk MP4, HLS, iframe, external page, dan API endpoint. Jenis sumber aktual harus diverifikasi dari respons API.
- **Komik:** Adapter katalog dan reader Manga, Manhwa, dan Manhua memakai rute yang tercantum pada dokumentasi publik Sanka Comic. Katalog aktif secara default. Reader memakai host gambar yang diizinkan.
- **Fallback providers:** Otakudesu dan Samehadaku sudah dipilih sebagai kandidat tahap berikutnya, tetapi adapter-nya belum dibuat/diaktifkan pada starter MVP ini.
- **Supabase:** skema SQL disediakan. Tanpa kredensial Supabase, aplikasi tetap bisa dipakai untuk uji UI/katalog, tetapi bookmark dan riwayat tidak persisten.
- **Telegram auth:** validasi `initData` aktif. Bypass hanya untuk local development dan harus dimatikan di production.

> Dokumentasi endpoint menyatakan rate limit tampilan 45 request/menit, sementara metadata menyebut 100. Aplikasi membatasi panggilan upstream secara konservatif menjadi 30 request/menit secara default.

## Prasyarat

- Node.js 20+
- npm 10+
- Bot Telegram dari BotFather
- HTTPS URL untuk Mini App (misalnya tunnel HTTPS saat pengembangan)
- Supabase project (opsional untuk uji awal, dibutuhkan untuk data persisten)

## Instalasi

```bash
cp .env.example .env
npm install
```

Isi `.env`:
- `BOT_TOKEN`: token bot.
- `WEB_APP_URL`: URL HTTPS frontend (untuk development gunakan tunnel ke Vite atau deploy).
- `BOT_USERNAME`: username bot tanpa `@`.
- `WEB_APP_SHORT_NAME`: short name Mini App jika sudah dibuat melalui BotFather; opsional.
- `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`: untuk fitur personalisasi.
- `ALLOWED_EMBED_HOSTS`: daftar hostname embed yang sudah Anda periksa dan izinkan, dipisahkan koma.

Jangan pernah commit `.env` atau service role key.

## Menjalankan lokal

Terminal 1:
```bash
npm run dev:backend
```

Terminal 2:
```bash
npm run dev:frontend
```

Vite berjalan di `http://localhost:5173`, backend di `http://localhost:3000`.
Vite meneruskan `/api` ke backend.

Untuk uji Mini App di Telegram, URL harus HTTPS. Gunakan tunnel HTTPS dan set `WEB_APP_URL` ke URL tersebut. Jika memakai Vite tunnel, jalankan Vite dengan host `0.0.0.0` dan atur `WEB_APP_URL` ke URL tunnel. Backend perlu dapat diakses oleh frontend; untuk pengujian sederhana, tunnel frontend tetap memakai proxy ke backend lokal yang berjalan.

Mode bot:
- Jika `WEBHOOK_URL` kosong, bot menggunakan long polling (cocok untuk development).
- Jika `WEBHOOK_URL` terisi, server mendaftarkan webhook pada `/telegram/webhook`.

## Menjalankan build produksi

```bash
npm run build
npm start
```

Express akan menyajikan `frontend/dist` dan API pada origin yang sama.

## Supabase

1. Buat project Supabase.
2. Buka SQL Editor.
3. Jalankan `supabase/schema.sql`.
4. Isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di environment server.

Backend menggunakan service role key dan selalu memfilter data dengan `user_id` yang diperoleh dari Telegram `initData` yang sudah diverifikasi. Jangan pernah menaruh service role key di frontend.

## Telegram Bot setup

1. Buat bot melalui BotFather.
2. Set domain Mini App ke domain HTTPS deployment.
3. Masukkan `BOT_TOKEN`, `BOT_USERNAME`, dan `WEB_APP_URL`.
4. Untuk webhook, isi `WEBHOOK_URL` dengan URL publik aplikasi (tanpa path; server akan menambahkan `/telegram/webhook`) dan `WEBHOOK_SECRET`.
5. Bot menyediakan `/start`, `/app`, `/search <keyword>`, dan `/help`.

Deep link detail menggunakan format Telegram Mini App:
`https://t.me/<BOT_USERNAME>/<WEB_APP_SHORT_NAME>?startapp=anime_<slug>`
Short name perlu dibuat/dikonfigurasi di BotFather. Jika belum ada, bot tetap menyediakan tombol Web App biasa.

## API internal

- `GET /api/health`
- `GET /api/catalog/home?type=anime|donghua`
- `GET /api/catalog/latest?type=anime|donghua&page=1`
- `GET /api/catalog/schedule?type=anime|donghua`
- `GET /api/catalog/search?type=anime|donghua&query=naruto&page=1`
- `GET /api/catalog/genres?type=anime|donghua`
- `GET /api/catalog/filter-options` (Animekompi)
- `GET /api/catalog/filter?...` (Animekompi)
- `GET /api/catalog/:type/detail/:slug`
- `GET /api/episodes/:type/:slug`
- `GET /api/episodes/:type/:slug/mirrors`
- `GET /api/comics/status` (status aktivasi Comic API)
- `GET /api/media/video/resolve?type=anime&slug=...` (menggabungkan episode dan mirror)
- `GET /api/media/comic/resolve?type=manhwa&slug=...&chapter=...` (halaman chapter dari host yang diizinkan)
- `GET /api/comics/:slug/chapter/:chapterSlug?type=manhwa` (rute kompatibilitas)
- `POST /api/auth/telegram`
- `GET/POST/DELETE /api/user/bookmarks`
- `GET/POST /api/user/history`
- `GET/PUT /api/user/settings`

`type` adalah `anime` atau `donghua`. Provider tidak dipilih oleh frontend secara bebas; backend mengikat anime ke Animekompi dan donghua ke Donghub.

## Catatan integrasi Sanka

File referensi yang tersedia mendokumentasikan endpoint dan fungsi, tetapi tidak memberikan contoh JSON aktual. Karena itu normalizer sengaja toleran terhadap beberapa nama field umum. Setelah pengujian endpoint, periksa `backend/src/providers/sanka/normalize.ts` dan sesuaikan alias field berdasarkan payload nyata.

Jangan menganggap URL embed otomatis bisa diputar di Telegram WebView. Hanya iframe dari host yang sudah diperiksa dan dimasukkan ke `ALLOWED_EMBED_HOSTS` yang ditampilkan. Tidak ada proxy media, scraping proteksi, atau bypass pembatasan provider.

## Batasan Render Free

- Service dapat sleep/cold start.
- Jangan proxy video atau gambar melalui Render.
- Simpan metadata/progres pengguna saja.
- Gunakan cache pendek untuk metadata.
- Rate limit upstream dibatasi 30 request/menit secara default.
- Untuk produksi dengan pengguna aktif, evaluasi kebutuhan hosting berbayar dan kebijakan penggunaan API.

## Smoke test

1. Buka `/api/health`.
2. Buka `/api/catalog/home?type=anime`.
3. Buka `/api/catalog/home?type=donghua`.
4. Cari judul melalui Mini App.
5. Buka detail dan pilih episode.
6. Periksa jenis source yang dikembalikan.
7. Uji video hanya pada source yang diizinkan.
8. Uji bot `/start`, `/app`, dan `/search naruto`.
9. Jalankan SQL Supabase dan uji bookmark/riwayat.
10. Uji Android, iOS, dan Telegram Desktop.

Ini adalah starter MVP yang dapat dijalankan, bukan klaim bahwa semua endpoint atau semua sumber streaming sudah tervalidasi live.


### Aktivasi komik

Isi `SANKA_COMIC_IMAGE_HOSTS` dengan hostname HTTPS yang telah ditinjau dan diizinkan untuk penyajian gambar chapter. Katalog komik aktif secara default. Reader mengenali URL gambar Softkomik yang dipublikasikan pada host `psy1.komik.im`. Variabel ini menambahkan host gambar lain yang sudah diperiksa. Reader memuat URL langsung dari host sumber. Supabase menyimpan metadata bookmark dan progres baca.

Jalankan uji integrasi lokal dengan `npm run build && node --test backend/test/media.integration.cjs`. Skenario ini menggunakan fixture HTTP lokal.

Katalog dan pencarian komik beralih ke sumber cadangan saat hasil kosong atau gagal. Detail yang pernah berhasil dapat digunakan kembali dari cache metadata hingga enam jam ketika upstream gagal. Reader mencari edisi cadangan berdasarkan kategori, judul, dan nomor chapter. Identitas asli tetap dipakai untuk bookmark dan riwayat. Semua sumber ini memakai host Sanka yang sama, sehingga fallback antar-provider juga bergantung pada ketersediaan host tersebut.

### URL halaman sumber dari JSON Sanka

Jika JSON berisi URL media langsung, reader dan player memakai URL tersebut. Untuk URL halaman sumber, isi `MEDIA_PAGE_RULES` dengan hostname HTTPS dan selector yang telah ditinjau. Contoh format dengan domain ilustratif:

```env
MEDIA_PAGE_RULES='{"reader.example":{"comic":"#chapter img","mediaHosts":["cdn.example"]},"video.example":{"video":"video, video source","mediaHosts":["cdn.example"]}}'
```

Untuk host gambar lain, daftarkan hostname di `SANKA_COMIC_IMAGE_HOSTS`. Backend mengambil HTML dari host yang diizinkan dan mengirim URL hasil parsing. Gambar serta video dimuat oleh browser dari sumbernya. Jika halaman tidak dapat diproses, aplikasi mempertahankan tautan sumber atau mencoba sumber cadangan. Konfigurasi ini memerlukan halaman publik dengan izin penggunaan media.

Untuk tautan chapter Komiku dari Sanka, reader sudah mengenali gambar `data-src` di bagian `#Baca_Komik` dan CDN `img.komiku.org`. Browser memuat gambar berurutan dari CDN. Jika CDN atau halaman sumber tidak dapat dijangkau, tautan sumber tetap tersedia.
