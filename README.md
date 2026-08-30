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
docker compose up -d --build
npm run test:container
docker compose down
```

Container hanya dipublikasikan ke `127.0.0.1:8080` secara default. Gunakan `BUITENWORKS_BIND_ADDRESS` dan `BUITENWORKS_PORT` bila perlu mengubah alamat atau port, misalnya:

```bash
BUITENWORKS_PORT=8081 docker compose up -d --build
```

Untuk akses TLS atau publik, tempatkan container di belakang reverse proxy eksternal. Konfigurasi tersebut bukan bagian dari proyek ini.
