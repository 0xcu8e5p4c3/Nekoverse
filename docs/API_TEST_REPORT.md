# Laporan pengujian NekoVerse

## Pemeriksaan langsung

- Permintaan HTTPS ke root host Sanka dari workspace menerima HTTP 403 dengan pesan dari sistem proteksi upstream.
- Permintaan dokumentasi anime melalui layanan pencarian juga melaporkan HTTP 403. Audit endpoint ditunda agar tidak meneruskan permintaan setelah penolakan.
- Dokumentasi komik terindeks publik, tetapi endpoint, payload, dan izin penyajian media belum diverifikasi. Tidak ada endpoint provider yang diberi status WORKING berdasarkan dokumentasi.

## Pemeriksaan lokal

- Instalasi lockfile via `npm ci` dan build workspace via `npm run build`.
- Smoke test HTTP menggunakan upstream lokal terkontrol untuk memeriksa penyajian frontend, pemisahan kategori, normalisasi URL cover relatif, penanganan HTTP 403 dan JSON rusak, serta penolakan nama probe di luar daftar.
- Smoke test lokal memverifikasi perilaku aplikasi dengan fixture. Verifikasi data aktual, validasi media, Supabase, Telegram WebView, dan deployment masih tertunda.
