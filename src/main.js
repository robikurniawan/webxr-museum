/* global AFRAME */

import "./components/desktop-locomotion.js";
import "./components/info-panel.js";
import "./components/interactive-item.js";
import "./components/controller-grabber.js";
import "./components/item-drag.js";

import { exportLayoutFile, uid } from "./utils/storage.js";
import {
  loadSavedLayout,
  saveLayout,
  clearSavedLayout,
  loadSavedRoom,
  saveRoom
} from "./utils/persist.js";
import { putBlob, revokeBlobUrl, resolveSrc, isIdbRef } from "./utils/idb.js";
import {
  initLibrary,
  listLibrary,
  findLibrary,
  getEntryUrl,
  addLibraryFile,
  addLibraryUrl,
  removeLibrary,
  onLibraryChange
} from "./utils/library.js";

/** Fallback saat belum ada data tersimpan di browser. */
const GALLERY_CONFIG_URL = "/gallery-layout.json";

const DEFAULT_ROOM = {
  src: "/assets/room.glb",
  name: "room.glb",
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  scale: [1, 1, 1]
};

async function loadGalleryConfig() {
  try {
    const res = await fetch(GALLERY_CONFIG_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const data = await res.json();
    const library = Array.isArray(data.library) ? data.library : [];
    const items = Array.isArray(data.items) ? data.items : [];
    return { library, items };
  } catch (e) {
    console.warn("[gallery] Gagal memuat", GALLERY_CONFIG_URL, e);
    flashHint("Tidak bisa memuat gallery-layout.json (lihat konsol).");
    return { library: [], items: [] };
  }
}

const sceneEl = document.querySelector("a-scene");
const itemsRoot = document.querySelector("#items-root");
const placementMarker = document.querySelector("#placement-marker");
const roomEntity = document.querySelector("#room-entity");

let mode = "view";
let layout = { items: [] };
let roomConfig = { ...DEFAULT_ROOM };
let selectedLibId = null;
let editingItemEl = null;
let itemDragging = false;
let saveTimer = null;

const els = {
  modeIndicator: document.querySelector("#mode-indicator"),
  modeLabel: document.querySelector("#mode-indicator .label"),
  btnToggleMode: document.querySelector("#btn-toggle-mode"),
  btnUploadRoom: document.querySelector("#btn-upload-room"),
  btnAddGlb: document.querySelector("#btn-add-glb"),
  btnExport: document.querySelector("#btn-export"),
  btnImport: document.querySelector("#btn-import"),
  btnClear: document.querySelector("#btn-clear"),
  editHelp: document.querySelector("#edit-help"),
  library: document.querySelector("#library"),
  libraryList: document.querySelector("#library-list"),
  itemEditor: document.querySelector("#item-editor"),
  edTitle: document.querySelector("#ed-title"),
  edDesc: document.querySelector("#ed-desc"),
  edScale: document.querySelector("#ed-scale"),
  edSave: document.querySelector("#ed-save"),
  edDelete: document.querySelector("#ed-delete"),
  edClose: document.querySelector("#ed-close"),
  fileRoom: document.querySelector("#file-room"),
  fileInput: document.querySelector("#file-input"),
  fileImport: document.querySelector("#file-import"),
  infoPanel: document.querySelector("#info-panel")
};

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveLayout(layout, listLibrary());
    saveTimer = null;
  }, 250);
}

function setMode(next) {
  mode = next;
  els.modeIndicator.dataset.mode = mode;
  els.modeLabel.textContent = mode === "edit" ? "EDIT MODE" : "VIEW MODE";
  els.btnToggleMode.textContent = mode === "edit" ? "View Mode" : "Edit Mode";
  els.btnUploadRoom.hidden = mode !== "edit";
  els.editHelp.hidden = mode !== "edit";
  els.library.hidden = mode !== "edit";
  if (mode === "view") {
    closeItemEditor();
    placementMarker.setAttribute("visible", false);
  } else {
    closeInfoPanel();
  }
}

function refreshLibraryUI() {
  const list = listLibrary();
  els.libraryList.innerHTML = "";
  if (list.length === 0) {
    const empty = document.createElement("li");
    empty.style.justifyContent = "center";
    empty.style.color = "var(--muted)";
    empty.textContent = "Belum ada item. Klik + Upload .glb";
    els.libraryList.appendChild(empty);
    return;
  }
  for (const entry of list) {
    const li = document.createElement("li");
    if (entry.id === selectedLibId) li.classList.add("selected");
    li.dataset.id = entry.id;
    const name = document.createElement("span");
    name.className = "name";
    const tag = entry.isUploaded ? " (upload)" : "";
    name.textContent = entry.name + tag;
    li.appendChild(name);
    const remove = document.createElement("span");
    remove.className = "remove";
    remove.textContent = "x";
    remove.title = "Hapus dari library";
    remove.addEventListener("click", (e) => {
      e.stopPropagation();
      removeLibrary(entry.id).then(() => {
        if (selectedLibId === entry.id) selectedLibId = null;
        scheduleSave();
      });
    });
    li.appendChild(remove);
    li.addEventListener("click", () => {
      selectedLibId = entry.id;
      refreshLibraryUI();
    });
    els.libraryList.appendChild(li);
  }
}

function spawnItem(itemData) {
  const lib = findLibrary(itemData.libId);
  if (!lib) {
    console.warn("Library entry not found for item", itemData);
    return null;
  }

  const el = document.createElement("a-entity");
  el.dataset.itemId = itemData.id;
  el.setAttribute("gltf-model", `url(${getEntryUrl(lib)})`);
  el.setAttribute("interactive-item", {
    itemId: itemData.id,
    title: itemData.title || "",
    description: itemData.description || ""
  });
  el.setAttribute("position", {
    x: itemData.position[0],
    y: itemData.position[1],
    z: itemData.position[2]
  });
  el.setAttribute("rotation", {
    x: itemData.rotation[0],
    y: itemData.rotation[1],
    z: itemData.rotation[2]
  });
  el.setAttribute("scale", {
    x: itemData.scale,
    y: itemData.scale,
    z: itemData.scale
  });
  itemsRoot.appendChild(el);
  return el;
}

function rebuildItems() {
  itemsRoot.innerHTML = "";
  for (const item of layout.items) spawnItem(item);
}

function persistFromScene() {
  const children = Array.from(itemsRoot.children);
  for (const el of children) {
    const id = el.dataset.itemId;
    const data = layout.items.find((i) => i.id === id);
    if (!data) continue;
    const p = el.object3D.position;
    const r = el.getAttribute("rotation");
    const s = el.object3D.scale.x;
    data.position = [p.x, p.y, p.z];
    data.rotation = [r.x, r.y, r.z];
    data.scale = s;
  }
  scheduleSave();
}

function placeItemAt(point) {
  if (!selectedLibId) {
    flashHint("Pilih item dari panel kanan dulu, lalu klik di ruangan.");
    return;
  }
  const lib = findLibrary(selectedLibId);
  if (!lib) return;

  const id = uid("item");
  const itemData = {
    id,
    libId: lib.id,
    title: lib.name,
    description: "Klik tombol Edit Mode lalu klik item untuk mengubah deskripsi.",
    position: [point.x, point.y, point.z],
    rotation: [0, 0, 0],
    scale: 1
  };
  layout.items.push(itemData);
  spawnItem(itemData);
  scheduleSave();
}

function flashHint(msg) {
  console.warn("[gallery]", msg);
  const flash = document.createElement("div");
  flash.textContent = msg;
  Object.assign(flash.style, {
    position: "fixed",
    bottom: "120px",
    left: "50%",
    transform: "translateX(-50%)",
    background: "rgba(0,0,0,0.85)",
    color: "#fff",
    padding: "10px 16px",
    borderRadius: "8px",
    zIndex: "999",
    fontSize: "14px"
  });
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 2200);
}

function openItemEditor(itemEl) {
  editingItemEl = itemEl;
  const data = layout.items.find((i) => i.id === itemEl.dataset.itemId);
  if (!data) return;
  els.edTitle.value = data.title || "";
  els.edDesc.value = data.description || "";
  els.edScale.value = data.scale ?? 1;
  els.itemEditor.hidden = false;
}

function closeItemEditor() {
  editingItemEl = null;
  els.itemEditor.hidden = true;
}

function openInfoPanel(itemEl) {
  const data = layout.items.find((i) => i.id === itemEl.dataset.itemId);
  if (!data) return;
  const panel = els.infoPanel.components["info-panel"];
  if (panel) panel.show(itemEl, { title: data.title, description: data.description });
}

function closeInfoPanel() {
  const panel = els.infoPanel.components["info-panel"];
  if (panel) panel.hide();
}

function refreshInfoPanelIfShowing(itemEl) {
  if (!els.infoPanel.getAttribute("visible")) return;
  const panel = els.infoPanel.components["info-panel"];
  const data = layout.items.find((i) => i.id === itemEl.dataset.itemId);
  if (panel && data) panel.show(itemEl, { title: data.title, description: data.description });
}

function deleteItem(itemEl) {
  const id = itemEl.dataset.itemId;
  layout.items = layout.items.filter((i) => i.id !== id);
  itemEl.parentElement?.removeChild(itemEl);
  closeItemEditor();
  closeInfoPanel();
  scheduleSave();
}

async function applyRoom(config) {
  roomConfig = { ...DEFAULT_ROOM, ...config };
  const url = await resolveSrc(roomConfig.src);
  if (!url) {
    flashHint("Model ruangan tidak ditemukan, memuat default.");
    roomConfig = { ...DEFAULT_ROOM };
    return applyRoom(roomConfig);
  }

  roomEntity.removeAttribute("gltf-model");
  roomEntity.setAttribute("gltf-model", `url(${url})`);
  roomEntity.setAttribute("position", {
    x: roomConfig.position[0],
    y: roomConfig.position[1],
    z: roomConfig.position[2]
  });
  roomEntity.setAttribute("rotation", {
    x: roomConfig.rotation[0],
    y: roomConfig.rotation[1],
    z: roomConfig.rotation[2]
  });
  roomEntity.setAttribute("scale", {
    x: roomConfig.scale[0],
    y: roomConfig.scale[1],
    z: roomConfig.scale[2]
  });
}

async function uploadRoom(file) {
  const key = "room-custom";
  await putBlob(key, file);
  revokeBlobUrl(key);

  roomConfig = {
    src: `idb:${key}`,
    name: file.name.replace(/\.glb$/i, ""),
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1]
  };
  await applyRoom(roomConfig);
  saveRoom(roomConfig);
  flashHint(`Ruangan diganti: ${roomConfig.name}`);
}

function setupRoomClickToPlace() {
  roomEntity.addEventListener("click", (evt) => {
    if (mode !== "edit") return;
    if (itemDragging) return;
    const inter = evt.detail?.intersection;
    if (!inter) return;
    placeItemAt(inter.point);
  });
}

function setupHud() {
  els.btnToggleMode.addEventListener("click", () =>
    setMode(mode === "view" ? "edit" : "view")
  );

  window.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select, [contenteditable]")) return;
    if (e.code === "KeyE") setMode(mode === "view" ? "edit" : "view");
  });

  els.btnUploadRoom.addEventListener("click", () => els.fileRoom.click());
  els.fileRoom.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await uploadRoom(file);
    } catch (err) {
      console.error(err);
      flashHint("Gagal mengunggah ruangan");
    }
    e.target.value = "";
  });

  els.btnAddGlb.addEventListener("click", () => els.fileInput.click());
  els.fileInput.addEventListener("change", async (e) => {
    for (const file of e.target.files) {
      try {
        await addLibraryFile(file);
        scheduleSave();
      } catch (err) {
        console.error(err);
        flashHint(`Gagal mengunggah ${file.name}`);
      }
    }
    e.target.value = "";
  });

  ["dragenter", "dragover"].forEach((ev) =>
    els.library.addEventListener(ev, (e) => {
      e.preventDefault();
      els.library.classList.add("dragover");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    els.library.addEventListener(ev, (e) => {
      e.preventDefault();
      els.library.classList.remove("dragover");
    })
  );
  els.library.addEventListener("drop", async (e) => {
    if (!e.dataTransfer?.files) return;
    for (const file of e.dataTransfer.files) {
      if (!/\.glb$/i.test(file.name)) continue;
      try {
        await addLibraryFile(file);
        scheduleSave();
      } catch (err) {
        console.error(err);
        flashHint(`Gagal mengunggah ${file.name}`);
      }
    }
  });

  els.btnExport.addEventListener("click", () =>
    exportLayoutFile(layout, listLibrary())
  );
  els.btnImport.addEventListener("click", () => els.fileImport.click());
  els.fileImport.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      if (Array.isArray(payload.library)) {
        for (const entry of payload.library) {
          if (!entry.src || isIdbRef(entry.src) || entry.src.startsWith("blob:")) continue;
          if (listLibrary().some((l) => l.src === entry.src)) continue;
          addLibraryUrl(entry.name, entry.src);
        }
      }
      if (Array.isArray(payload.items)) {
        layout.items = payload.items;
        rebuildItems();
      }
      scheduleSave();
      flashHint("Import sukses");
    } catch (err) {
      console.error(err);
      flashHint("Gagal membaca file JSON");
    }
    e.target.value = "";
  });

  els.btnClear.addEventListener("click", async () => {
    if (!confirm("Hapus semua item dan reset tata letak tersimpan?")) return;
    clearSavedLayout();
    const config = await loadGalleryConfig();
    layout = { items: config.items };
    await initLibrary(config.library);
    rebuildItems();
    closeInfoPanel();
    closeItemEditor();
    flashHint("Tata letak direset ke gallery-layout.json");
  });

  els.edSave.addEventListener("click", () => {
    if (!editingItemEl) return;
    const data = layout.items.find((i) => i.id === editingItemEl.dataset.itemId);
    if (!data) return;
    data.title = els.edTitle.value.trim();
    data.description = els.edDesc.value.trim();
    const scale = parseFloat(els.edScale.value) || 1;
    data.scale = scale;
    editingItemEl.setAttribute("interactive-item", {
      itemId: data.id,
      title: data.title,
      description: data.description
    });
    editingItemEl.setAttribute("scale", { x: scale, y: scale, z: scale });
    refreshInfoPanelIfShowing(editingItemEl);
    closeItemEditor();
    scheduleSave();
  });
  els.edDelete.addEventListener("click", () => {
    if (!editingItemEl) return;
    if (!confirm("Hapus item ini?")) return;
    deleteItem(editingItemEl);
  });
  els.edClose.addEventListener("click", closeItemEditor);
}

function expose() {
  window.__galleryAPI = {
    getMode: () => mode,
    setMode,
    openItemEditor,
    openInfoPanel,
    closeInfoPanel,
    refreshInfoPanelIfShowing,
    persistFromScene,
    deleteItem,
    isItemDragging: () => itemDragging,
    setItemDragging: (v) => {
      itemDragging = !!v;
    }
  };
}

function detectMissingRoom() {
  let loaded = false;
  roomEntity.addEventListener("model-loaded", () => {
    loaded = true;
  });
  setTimeout(() => {
    if (!loaded) {
      flashHint(
        "room.glb belum ditemukan. Upload di Edit Mode atau letakkan di assets/room.glb."
      );
    }
  }, 6000);
}

async function boot() {
  const savedRoom = loadSavedRoom();
  await applyRoom(savedRoom || DEFAULT_ROOM);
  if (savedRoom) saveRoom(roomConfig);

  const saved = loadSavedLayout();
  const config = saved || (await loadGalleryConfig());
  layout = { items: config.items };
  await initLibrary(config.library);
  onLibraryChange(refreshLibraryUI);
  refreshLibraryUI();

  expose();
  setupHud();
  setMode("view");

  if (sceneEl.hasLoaded) {
    setupRoomClickToPlace();
    rebuildItems();
    detectMissingRoom();
  } else {
    sceneEl.addEventListener("loaded", () => {
      setupRoomClickToPlace();
      rebuildItems();
      detectMissingRoom();
    });
  }
}

boot();
