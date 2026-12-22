# PMTiles MVT Server

Proyek ini menyajikan file PMTiles sebagai peta web MVT dan juga menyediakan endpoint server yang dapat dipakai oleh QGIS, Leaflet, MapLibre, atau ArcGIS.

## Alternatif gratis yang direkomendasikan

### 1. GitHub Pages (paling sederhana)

GitHub Pages cocok untuk viewer browser. File `.pmtiles` disimpan di `sample-data/` dan browser mengambil byte yang dibutuhkan melalui HTTP Range Request.

- Gratis untuk repository publik.
- Tidak perlu database, bucket berbayar, atau VPS.
- Mendukung project/public GIS.
- Tidak mengubah file menjadi endpoint XYZ; gunakan URL PMTiles langsung di viewer.

Deploy sudah tersedia lewat `.github/workflows/deploy.yml`.

### 2. Server Node gratis (QGIS/XYZ/TileJSON)

`server.js` menyediakan:

- Viewer statis di `/`.
- HTTP Range untuk file `.pmtiles`.
- TileJSON di `/kec-sukasari.json`.
- Tile XYZ/PBF di `/kec-sukasari/{z}/{x}/{y}.mvt`.
- CORS untuk browser.

Jalankan lokal:

```powershell
npm install
npm start
```

Server tersedia di `http://localhost:8000`.

Contoh:

```text
http://localhost:8000/kec-sukasari.json
http://localhost:8000/kec-sukasari/12/3273/2167.mvt
```

Server ini dapat deploy ke platform Node gratis dengan web service, misalnya Render Free atau Railway trial. Kuota dan kebijakan spin-down dapat berubah, jadi versi GitHub Pages adalah pilihan paling stabil untuk hosting gratis jangka panjang.

### 3. Supabase Storage

Project Supabase yang dibuat untuk proyek ini:

- Project: `pmtiles-mvt`
- Project ID: `odppzfwkmfbfprlroozf`
- Region: Singapore (`ap-southeast-1`)
- URL: `https://odppzfwkmfbfprlroozf.supabase.co`
- Bucket publik: `pmtiles`

URL publik PMTiles:

```text
https://odppzfwkmfbfprlroozf.supabase.co/storage/v1/object/public/pmtiles/kec-sukasari.pmtiles
https://odppzfwkmfbfprlroozf.supabase.co/storage/v1/object/public/pmtiles/rute_bandung.pmtiles
https://odppzfwkmfbfprlroozf.supabase.co/storage/v1/object/public/pmtiles/lokasi_saya.pmtiles
```

#### Aksi manual yang diperlukan

1. Buka [Supabase Dashboard](https://supabase.com/dashboard/project/odppzfwkmfbfprlroozf/storage/buckets).
2. Pilih bucket `pmtiles`.
3. Upload ketiga file dari folder `sample-data/`:
   - `kec-sukasari.pmtiles`
   - `rute_bandung.pmtiles`
   - `lokasi_saya.pmtiles`
4. Pastikan bucket bertanda `Public`.
5. Buka situs viewer dan klik tombol **Supabase Storage**.

Supabase Storage tidak memerlukan publishable key pada frontend untuk mendownload dari bucket publik. Jangan menaruh `service_role` key atau secret database di repository atau JavaScript frontend.

### 4. GitHub Releases

GitHub Releases dapat menyimpan file PMTiles yang terlalu besar untuk repository. Gunakan asset browser download sebagai URL PMTiles. Pastikan server CDN tersebut mendukung `Range` dan CORS untuk browser.

## Menjalankan tanpa Cloudflare R2

Untuk penggunaan viewer, buka situs GitHub Pages atau server Node lalu masukkan salah satu URL:

```text
./sample-data/kec-sukasari.pmtiles
./sample-data/rute_bandung.pmtiles
```

Untuk data baru, tambahkan file `.pmtiles` ke `sample-data/` atau ubah `safeArchivePath()` agar menunjuk ke folder penyimpanan data Anda.

## Konversi GeoJSON menjadi PMTiles

Workflow `.github/workflows/convert-pmtiles.yml` dapat dijalankan manual dari tab Actions. Hasilnya tersedia sebagai GitHub Actions artifact.

Konversi lokal menggunakan Tippecanoe:

```powershell
tippecanoe -zg --projection=EPSG:4326 `
  -o sample-data/rute_bandung.pmtiles `
  -l rute_bandung `
  --drop-densest-as-needed `
  --extend-zooms-if-still-dropping `
  --force `
  sample-data/sample_rute.geojson
```

## Deploy GitHub Pages

1. Push repository ke branch `main`.
2. Buka `Settings > Pages`.
3. Pilih source `GitHub Actions`.
4. Workflow akan publikasi situs otomatis.

## Deploy Node

Platform Node membutuhkan:

- Build command: `npm install`
- Start command: `npm start`
- Environment variable: `PORT=<port yang diberikan platform>`

Untuk deploy permanen, simpan file `.pmtiles` pada filesystem image/repository atau mounting storage. Jangan menyimpan kredensial bucket dalam frontend.
