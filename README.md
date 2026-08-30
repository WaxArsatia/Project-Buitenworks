# Buitenworks

Buitenworks adalah prototipe e-commerce fashion statis. Fokusnya ada pada antarmuka dan pengalaman pengguna, sehingga login, profil, wishlist, keranjang, dan checkout hanya berjalan sebagai demo lokal di browser. Tidak ada backend, pembayaran nyata, atau data sensitif yang dikirim maupun disimpan oleh proyek ini.

## Teknologi

- HTML, CSS, dan JavaScript tanpa framework.
- Playwright untuk verifikasi browser.
- Nginx unprivileged dalam container untuk menjalankan situs statis.

## Struktur

```text
Project-Buitenworks/
├── index.html              # Beranda
├── catalog.html            # Katalog produk
├── community.html          # Galeri komunitas
├── archives.html           # Arsip
├── about.html              # Informasi brand
├── login.html              # Demo masuk
├── account.html            # Demo profil
├── styles.css              # Gaya situs
├── scripts.js              # Interaksi browser
└── assets/                 # Gambar dan logo
```

## Prasyarat

- Node.js 24
- Docker dengan Docker Compose

## Menjalankan dan memverifikasi

```bash
npm ci
npx playwright install chromium
npm run verify
cp .env.example .env
docker compose up -d --build
npm run test:container
docker compose down
```

Docker Compose membaca `.env` secara otomatis. Atur port yang dipublikasikan pada host melalui `PUBLISH_PORT`:

```dotenv
PUBLISH_PORT=3000
```

Port internal container tetap `8080`. File `.env` tidak disimpan di Git; gunakan `.env.example` sebagai template untuk setiap deployment.

Untuk akses TLS atau publik, tempatkan container di belakang reverse proxy eksternal. Konfigurasi tersebut bukan bagian dari proyek ini.
