# PMTiles MVT Server

Viewer Web GIS untuk menampilkan arsip PMTiles menggunakan MapLibre GL JS dan protokol PMTiles. Data default dimuat langsung dari Supabase Storage, sehingga GitHub Pages hanya perlu menyajikan frontend statis.

## Arsitektur yang digunakan

```text
Browser / GitHub Pages
        |
        | HTTP Range Request
        v
Supabase Storage
Bucket public: pmtiles
        |
        v
File .pmtiles
```

- **GitHub Pages:** menyajikan HTML, CSS, dan JavaScript viewer.
- **Supabase Storage:** menyimpan arsip PMTiles dan melayani URL publik.
- **MapLibre GL JS:** menampilkan basemap dan layer vektor.
- **Pustaka PMTiles:** membaca header dan byte tile melalui HTTP Range Request.
- **Server Node.js:** opsional untuk endpoint TileJSON dan tile XYZ/PBF saat dijalankan secara lokal atau pada layanan Node.

Project Supabase yang digunakan:

```text
Project: pmtiles-mvt
Project ID: odppzfwkmfbfprlroozf
Region: Singapore
Bucket: pmtiles
URL: https://odppzfwkmfbfprlroozf.supabase.co
```

## Struktur proyek

```text
pmtiles-mvt-server/
├── index.html
├── style.css
├── app.js
├── server.js
├── serve.py
├── package.json
├── package-lock.json
├── README.md
├── sample-data/
│   ├── kec-sukasari.pmtiles
│   ├── rute_bandung.pmtiles
│   ├── lokasi_saya.pmtiles
│   ├── sample_rute.geojson
│   └── Kecamatan-Sukasari-KEL_DESA.geojson
└── .github/workflows/
    ├── deploy.yml
    └── convert-pmtiles.yml
```

### File utama

- `index.html` berisi layout viewer, panel kontrol, dan pustaka MapLibre/PMTiles.
- `style.css` mengatur tampilan halaman dan panel.
- `app.js` berisi konfigurasi Supabase, pemuatan PMTiles, pilihan preset, styling layer, dan pemeriksaan fitur.
- `server.js` menyediakan frontend dan endpoint TileJSON/XYZ untuk server Node.js lokal.
- `serve.py` menyediakan server Python lokal yang mendukung HTTP Range.
- `sample-data/` berisi arsip PMTiles dan sumber GeoJSON.
- `deploy.yml` menerbitkan situs statis ke GitHub Pages.
- `convert-pmtiles.yml` mengonversi GeoJSON menjadi PMTiles melalui Tippecanoe.

## Arsip di Supabase

Bucket publik `pmtiles` berisi tiga arsip:

```text
kec-sukasari.pmtiles
rute_bandung.pmtiles
lokasi_saya.pmtiles
```

URL publiknya menggunakan pola berikut:

```text
https://odppzfwkmfbfprlroozf.supabase.co/storage/v1/object/public/pmtiles/NAMA_FILE.pmtiles
```

Saat halaman pertama kali dibuka, `app.js` memuat `kec-sukasari.pmtiles` dari URL Supabase tersebut. Tombol preset dapat digunakan untuk memuat:

- Kecamatan Sukasari dari Supabase.
- Rute Bandung dari Supabase.
- Lokasi Saya dari Supabase.
- Kecamatan Sukasari dari file lokal yang tersedia di `sample-data/`.

## Fitur viewer

- Memuat arsip PMTiles dari URL Supabase atau URL publik lain.
- Memilih file `.pmtiles` langsung dari komputer.
- Menampilkan metadata zoom, batas wilayah, tipe, dan nama layer.
- Membuat layer fill, line, dan circle berdasarkan layer sumber MVT.
- Menampilkan atribut fitur yang diklik.
- Mengubah warna utama, opasitas fill, dan lebar garis.
- Berpindah antara basemap OSM, Jalan, Terang, dan Satelit.
- Melakukan zoom ke batas arsip PMTiles.

## Menjalankan secara lokal

### Server Node.js

Persyaratan Node.js 18 atau lebih baru.

```powershell
npm install
npm start
```

Buka `http://localhost:8000`.

Server menyediakan:

```text
http://localhost:8000/nama-arsip.json
http://localhost:8000/nama-arsip/{z}/{x}/{y}.mvt
http://localhost:8000/nama-arsip/{z}/{x}/{y}.pbf
```

Nama arsip diambil dari file PMTiles di `sample-data/`.

### Server Python

```powershell
python serve.py
```

Server Python menyajikan viewer dan mendukung HTTP Range untuk file PMTiles. Server ini tidak menyediakan TileJSON atau endpoint XYZ.

## Konversi GeoJSON

Konversi dapat dijalankan manual melalui GitHub Actions:

1. Buka tab **Actions**.
2. Jalankan workflow **Convert GeoJSON to PMTiles (Tippecanoe)**.
3. Masukkan path GeoJSON dan nama output.
4. Unduh arsip PMTiles dari GitHub Actions artifact.

Contoh konversi lokal:

```powershell
tippecanoe -zg --projection=EPSG:4326 `
  -o sample-data/rute_bandung.pmtiles `
  -l rute_bandung `
  --drop-densest-as-needed `
  --extend-zooms-if-still-dropping `
  --force `
  sample-data/sample_rute.geojson
```

## GitHub Pages

Workflow `.github/workflows/deploy.yml` menerbitkan situs saat push ke branch `main` atau `master`, atau saat dijalankan manual.

Pengaturan repository:

1. Buka **Settings > Pages**.
2. Pilih **GitHub Actions** sebagai source.
3. Pastikan workflow deployment berhasil.

Setelah deploy, viewer mengambil data langsung dari Supabase Storage. GitHub Pages tidak menjalankan [server.js](server.js) atau [serve.py](serve.py).
