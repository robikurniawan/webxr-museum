# VR Gallery (A-Frame + WebXR)

VR/Web viewer untuk menampilkan **denah ruangan `.glb`** Anda dan menambahkan **item interaktif `.glb`** di dalamnya (lukisan, patung, info point, dll). Bisa dijelajahi di **headset VR** apa pun yang punya WebXR (Meta Quest, Vive, Index, Pico, dst.) maupun di **browser desktop** biasa.

## Fitur

- Load `.glb` ruangan sebagai environment
- **Edit Mode**: klik di permukaan ruangan untuk meletakkan item
- **View Mode**: klik item -> panel info 3D floating muncul (selalu menghadap user)
- **VR controller**: laser pointer untuk klik, **grip** untuk grab item, **joystick** kanan/kiri untuk rotate, atas/bawah untuk scale
- **Teleport** locomotion (anti motion-sickness) dengan tombol kiri-bawah controller
- **Desktop fallback**: WASD + mouse drag untuk look + click untuk berinteraksi
- **`public/gallery-layout.json`**: daftar model (`library`) + penempatan (`items`); edit lalu reload
- **Export / Import** layout JSON (sesi: geser/tambah item hanya di memori sampai Anda export ke file atau ubah JSON)
- Drag-drop file `.glb` runtime untuk menambah item (tanpa rebuild)

## Setup

```bash
cd vr-gallery
npm install
```

Letakkan file ruangan Anda sebagai:

```
assets/room.glb
```

(opsional) letakkan file `.glb` item di:

```
assets/items/lukisan-1.glb
assets/items/patung-1.glb
```

dan tambahkan entri di array `library` di **`public/gallery-layout.json`** (pakai `id` unik; `items` mengacu lewat `libId`):

```json
"library": [
  { "id": "lib-lukisan-1", "name": "Lukisan 1", "src": "/assets/items/lukisan-1.glb" },
  { "id": "lib-patung-1", "name": "Patung 1", "src": "/assets/items/patung-1.glb" }
]
```

> Anda juga bisa upload file `.glb` runtime via tombol **+ Upload .glb** atau drag-drop ke panel **Item Library** (cuma tersimpan untuk session).

## Menjalankan

### Local desktop (HTTP)

```bash
npm run dev
```

Buka `http://localhost:5173`. WebXR di browser desktop bekerja via `localhost`. Klik **VR** di pojok kanan-bawah jika headset terhubung (PC VR, Quest Link).

### Akses dari Quest Browser di jaringan yang sama (HTTPS wajib)

```bash
npm run dev:https
```

1. Lihat IP komputer Anda, misal `192.168.1.5`
2. Pastikan headset Quest dan komputer satu Wi-Fi
3. Di Quest Browser buka `https://192.168.1.5:5173`
4. Terima warning sertifikat (self-signed)
5. Klik **VR**

### Akses dari Quest via USB (paling stabil)

```bash
adb reverse tcp:5173 tcp:5173
```

Lalu di Quest Browser buka `http://localhost:5173` (HTTPS tidak dibutuhkan untuk localhost).

## Cara Pakai

### Desktop

| Aksi | Kontrol |
|---|---|
| Jalan | `W` `A` `S` `D` |
| Lihat sekitar | Drag mouse |
| Toggle Edit / View | `E` atau tombol Edit Mode |
| Klik item | Klik kiri |
| Lepas mouse | `Esc` |

### VR (controller)

| Aksi | Kontrol |
|---|---|
| Teleport | Joystick kiri (dorong ke depan, lepas untuk teleport) |
| Klik / pilih | Trigger kanan |
| Grab item | Grip / squeeze kanan |
| Rotasi item (sambil grab) | Joystick kanan kiri/kanan |
| Scale item (sambil grab) | Joystick kanan atas/bawah |
| Lepas item | Lepas grip |

### Edit Mode (desktop saja)

1. Tekan `E` untuk masuk Edit Mode
2. Upload `.glb` lewat **+ Upload .glb** atau drag-drop ke panel **Item Library**
3. Klik nama item di library untuk memilihnya
4. Klik di lantai/dinding ruangan -> item muncul di sana
5. Klik item yang sudah ada untuk **edit judul, deskripsi, scale**, atau **hapus**
6. Tekan `E` lagi untuk keluar -> item siap dijelajahi di VR

## Struktur Proyek

```
vr-gallery/
├── index.html              # A-Frame scene
├── package.json
├── vite.config.js
├── assets/
│   ├── room.glb            # ruangan Anda
│   └── items/              # item .glb (opsional)
├── src/
│   ├── main.js             # entry, HUD, state
│   ├── styles.css
│   ├── components/
│   │   ├── desktop-locomotion.js
│   │   ├── info-panel.js
│   │   ├── interactive-item.js
│   │   └── controller-grabber.js
│   └── utils/
│       ├── library.js
│       └── storage.js
└── README.md
```

## Tips

- **File terlalu besar?** Kompres `.glb` Anda dengan [gltf-transform](https://gltf-transform.dev/) atau [Blender + Draco](https://docs.blender.org/manual/en/latest/addons/import_export/scene_gltf2.html). Target: <20 MB untuk pengalaman VR yang lancar.
- **Teleport tidak jalan di VR?** Pastikan ruangan (`#room-entity`) punya class `floor` atau `navmesh`. Class default sudah kami set tapi bisa disesuaikan di `index.html` baris `class="navmesh floor clickable"`.
- **Ada glitch posisi setelah grab di VR?** Posisi di memori; refresh memuat ulang dari `gallery-layout.json`. Untuk menyimpan posisi baru, pakai **Export** atau salin ke `public/gallery-layout.json`.
- **Mau menambah animasi pada klik?** Edit `src/components/interactive-item.js` — tambahkan handler animasi pada event `click`.
- **HUD terlihat di VR?** Seharusnya tidak — kelas `.a-enter-vr-active` akan menyembunyikannya. Cek `styles.css` jika butuh penyesuaian.

## Browser yang Direkomendasikan

| Device | Browser |
|---|---|
| Meta Quest 2/3/Pro | **Quest Browser** (built-in) |
| PC + headset (Index/Vive/Quest Link) | **Chrome** atau **Edge** terbaru |
| Pico 4 | **Pico Browser** (built-in) |
| Desktop tanpa headset | Chrome / Edge / Firefox / Safari |

WebXR butuh **HTTPS** kecuali di `localhost`.
