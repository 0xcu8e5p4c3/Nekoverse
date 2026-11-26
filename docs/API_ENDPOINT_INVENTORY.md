# Inventaris endpoint NekoVerse

Rute berikut berasal dari `docs/API_DECISIONS.md` dan adapter pada commit awal `d3a2032`. Struktur payload masih perlu diverifikasi. Status Untested berarti belum ada respons langsung dari endpoint tersebut.

| Provider | Endpoint GET | Function | Status | Response Structure |
|---|---|---|---|---|
| Animekompi | /anime/animekompi/home | Home | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/terbaru?page=1 | Latest | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/schedule | Schedule | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/search?q=…&page=1 | Search | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/filterlist | Filter options | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/filter | Filter | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/genres | Genres | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/detail/:slug | Detail | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/episode/:slug | Episode | Untested | Belum terverifikasi |
| Animekompi | /anime/animekompi/episode/:slug/mirrors | Mirrors | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/home?page=1 | Home | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/latest?page=1 | Latest | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/popular?page=1 | Popular | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/schedule | Schedule | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/search/:query | Search | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/genre/:slug | Genre | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/detail/:slug | Detail | Untested | Belum terverifikasi |
| Donghub | /anime/donghub/episode/:slug | Episode | Untested | Belum terverifikasi |

Dokumentasi publik [Sanka Comic](https://www.sankavollerei.web.id/comic) mencantumkan antara lain `/comic/homepage`, `/comic/comic/:slug`, `/comic/chapter/:slug`, `/comic/chapter/:slug/navigation`, dan `/comic/type/:type`. Semuanya masih Untested. Bentuk respons dan izin penyajian gambar chapter belum diverifikasi.

Kuramanime berstatus Disabled sesuai rencana. Inventaris lengkap untuk provider lainnya memerlukan `API_REFERENCE.md`, `API.html`, atau akses ke [dokumentasi anime Sanka](https://www.sankavollerei.web.id/anime).

## Rute komik yang dipakai adapter

Sumber rute adalah [dokumentasi publik Sanka Comic](https://www.sankavollerei.web.id/comic). Status mengacu pada upstream produksi. Fixture lokal hanya menguji kontrak adapter.

| Provider | Endpoint GET | Function | Status | Response Structure |
|---|---|---|---|---|
| Sanka Comic | /comic/type/:type | Katalog per jenis | HTTP 200 (Manga, daftar kosong) | Adapter menerima daftar judul |
| Sanka Comic | /comic/populer | Populer | Untested | Adapter menyaring daftar berdasarkan tipe eksplisit |
| Sanka Comic | /comic/search?q=… | Search | Untested | Adapter menyaring daftar berdasarkan tipe eksplisit |
| Sanka Comic | /comic/comic/:slug | Detail dan chapter | Untested | Adapter memerlukan tipe, judul, dan ID chapter |
| Sanka Comic | /comic/chapter/:slug | Halaman chapter | Untested | Adapter menerima array URL atau objek gambar dari host yang diizinkan |

## Provider cadangan dari comic-api.md

Rute katalog, pencarian, detail, dan chapter di bawah memakai pola dari lampiran. Implementasi ada di `backend/src/providers/sanka/comic.sources.ts`. Respons produksi dan bentuk payload mayoritas sumber masih perlu diverifikasi.

| Sumber | Cakupan adapter | Pemeriksaan produksi |
|---|---|---|
| Sanka Comic | Type, popular, search, detail, chapter | Type Manga HTTP 200 dengan daftar kosong |
| BacaKomik | Type, popular, search, detail, chapter | Type Manga HTTP 403 |
| Westmanga | Type, popular, search, detail, chapter | Belum diuji |
| Komikindo / Kmkindo | Type, popular, search, detail, chapter | Belum diuji |
| Softkomik | Type, search, detail, chapter berdasarkan ID angka | Belum diuji |
| Mangakita | List, search, detail, chapter | Belum diuji |
| Kiryuu | Latest, popular, search, detail, chapter | Belum diuji |
| Shinigami | Latest, popular, search, detail, daftar chapter, read | Belum diuji |
| Maid Comic | Latest, search, detail, chapter | Belum diuji |
| Komikstation | List, popular, search, detail, chapter | Belum diuji, ditandai error di lampiran |

Meganei didokumentasikan untuk batch tanpa endpoint gambar chapter. Mangasusuku ditandai 18+ dalam lampiran. Novel merupakan jenis konten tersendiri.
