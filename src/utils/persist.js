const LAYOUT_KEY = "vr-gallery-layout-v2";
const ROOM_KEY = "vr-gallery-room-v1";

export function loadSavedLayout() {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return {
      library: Array.isArray(data.library) ? data.library : [],
      items: Array.isArray(data.items) ? data.items : []
    };
  } catch (e) {
    console.warn("[gallery] Gagal memuat layout tersimpan", e);
    return null;
  }
}

export function saveLayout(layout, library) {
  const payload = {
    version: 2,
    savedAt: new Date().toISOString(),
    items: layout.items,
    library: library.map((entry) => ({
      id: entry.id,
      name: entry.name,
      src: entry.src
    }))
  };
  localStorage.setItem(LAYOUT_KEY, JSON.stringify(payload));
}

export function clearSavedLayout() {
  localStorage.removeItem(LAYOUT_KEY);
}

export function loadSavedRoom() {
  try {
    const raw = localStorage.getItem(ROOM_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.warn("[gallery] Gagal memuat room tersimpan", e);
    return null;
  }
}

export function saveRoom(config) {
  localStorage.setItem(
    ROOM_KEY,
    JSON.stringify({
      version: 1,
      savedAt: new Date().toISOString(),
      ...config
    })
  );
}

export function clearSavedRoom() {
  localStorage.removeItem(ROOM_KEY);
}
