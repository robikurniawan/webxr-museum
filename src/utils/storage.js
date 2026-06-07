/**
 * Export layout JSON. Konfigurasi utama disimpan otomatis di localStorage + IndexedDB (lihat persist.js).
 */

export function exportLayoutFile(layout, library) {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    items: layout.items,
    library: library.map((entry) => ({
      id: entry.id,
      name: entry.name,
      src: entry.src // only persisted refs export — Blob URLs will not work cross-session
    }))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vr-gallery-layout-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function uid(prefix = "id") {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}
