# Assets

Letakkan file `.glb` Anda di sini.

```
assets/
├── room.glb        <-- WAJIB: file ruangan Anda
└── items/          <-- OPSIONAL: file .glb yang akan jadi item interaktif
    ├── lukisan-1.glb
    └── patung-1.glb
```

Daftarkan item bawaan di `src/main.js` pada konstanta `BUILTIN_LIBRARY`,
atau cukup upload runtime via tombol "+ Upload .glb" di Edit Mode.

Jika `room.glb` tidak ditemukan, scene akan kosong dan muncul peringatan
di pojok bawah setelah 6 detik. Tambahkan file Anda lalu reload browser.
