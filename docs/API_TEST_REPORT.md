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
