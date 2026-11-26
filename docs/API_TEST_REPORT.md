# Laporan pengujian NekoVerse

## Pemeriksaan langsung

- Permintaan HTTPS ke root host Sanka dari workspace menerima HTTP 403 dengan pesan dari sistem proteksi upstream.
- Permintaan dokumentasi anime melalui layanan pencarian juga melaporkan HTTP 403. Audit endpoint ditunda agar tidak meneruskan permintaan setelah penolakan.
- Dokumentasi komik terindeks publik, tetapi endpoint, payload, dan izin penyajian media belum diverifikasi. Tidak ada endpoint provider yang diberi status WORKING berdasarkan dokumentasi.

## Pemeriksaan lokal

- Instalasi lockfile via `npm ci` dan build workspace via `npm run build`.
- Smoke test HTTP menggunakan upstream lokal terkontrol untuk memeriksa penyajian frontend, pemisahan kategori, normalisasi URL cover relatif, penanganan HTTP 403 dan JSON rusak, serta penolakan nama probe di luar daftar.
- Smoke test lokal memverifikasi perilaku aplikasi dengan fixture. Verifikasi data aktual, validasi media, Supabase, Telegram WebView, dan deployment masih tertunda.

## Integrasi resolver

`npm run build && node --test backend/test/media.integration.cjs` menjalankan build dan integrasi HTTP dengan server fixture lokal. Skenario meliputi MIME HLS tanpa ekstensi, iframe yang diizinkan, tautan download yang dikeluarkan dari playback, kegagalan episode atau mirror secara terpisah, isolasi katalog dan detail komik, keanggotaan chapter, dan posisi gambar yang dipertahankan saat suatu host ditolak.

Rute aplikasi dan fixture telah diperiksa. Payload produksi Sanka, izin host gambar, playback media aktual, dan Telegram WebView masih memerlukan verifikasi.

Uji Chromium headless dengan fixture lokal memverifikasi katalog manhwa, tautan chapter dari halaman detail, dan pesan saat gambar halaman berasal dari host yang tidak diizinkan.

## Pemeriksaan sumber cadangan

- Integrasi lokal menguji fallback katalog saat HTTP 200 berisi `status: false`, identitas dan penolakan kategori yang salah untuk detail provider cadangan, serta fallback chapter setelah respons utama HTTP 404. Gambar cadangan dipakai setelah satu kecocokan judul dan nomor chapter ditemukan.
- Pemeriksaan langsung `/comic/type/manga` menerima HTTP 200 dengan array kosong. `/comic/bacakomik/only/manga` mengembalikan HTTP 403. Pengujian langsung dihentikan setelah penolakan tersebut. Pemutaran reader dengan gambar produksi belum terverifikasi.
- Uji Chromium dengan fixture lokal memverifikasi tautan katalog dan detail membawa ID sumber cadangan, serta reader menampilkan pemberitahuan saat menggunakan sumber cadangan.

## URL halaman sumber

`npm run build && node --test backend/test/*.cjs` memverifikasi ekstraksi gambar berurutan dari HTML fixture, resolusi URL relatif, MP4/HLS di elemen video, penolakan host tak terdaftar dan IP privat, serta respons rute chapter saat JSON Sanka hanya menyertakan tautan sumber. Verifikasi end-to-end pada host produksi memerlukan aturan host dan selector yang sudah ditinjau.

## Perbaikan katalog, cover, dan playback

- Dengan respons Sanka asli dan tanpa konfigurasi host tambahan, adapter memuat 24 judul Softkomik pada setiap kategori Manga, Manhwa, dan Manhua. Reader mendapatkan tiga URL gambar untuk satu chapter Manhwa. Satu URL gambar diuji langsung dengan HTTP 200.
- Animekompi Home menormalisasi 55 cover. URL contoh cover lama mengalihkan ke host v11 dan menghasilkan JPEG. Episode contoh menghasilkan mirror MP4 yang diklasifikasikan sebagai dapat diputar; server media mengembalikan HTTP 200 dengan `video/mp4`.
- Build dan empat uji integrasi/unit lulus. Pemutaran pada perangkat pengguna dan Telegram WebView belum diuji.

Parser Komiku menemukan 32 URL gambar berurutan dalam HTML publik chapter contoh. Satu URL CDN merespons HTTP 200 dengan `image/webp`. Koneksi HTTPS langsung dari proses Node di workspace ditolak (`ECONNREFUSED`), sehingga alur jaringan penuh masih perlu diuji pada mesin yang menjalankan backend. Uji lokal memverifikasi aturan host dan selector melalui respons HTML terkontrol.
