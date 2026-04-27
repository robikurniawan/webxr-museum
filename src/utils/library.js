import { uid } from "./storage.js";

/**
 * The library holds .glb sources that the user can place as items.
 * Each entry: { id, name, src, isBlob }
 *
 * - "src" can be a path under /assets/items/foo.glb (persistent)
 *   OR a blob:... URL (only valid for current page session).
 * - When the user uploads at runtime we use Blob URLs so no server upload is needed.
 *   Those entries are flagged `isBlob: true` and won't survive a page reload.
 */

const PERSIST_KEY = "vr-gallery-library-v1";

let entries = [];
const listeners = new Set();

function persist() {
  const persistable = entries
    .filter((e) => !e.isBlob)
    .map((e) => ({ id: e.id, name: e.name, src: e.src }));
  localStorage.setItem(PERSIST_KEY, JSON.stringify(persistable));
}

function emit() {
  listeners.forEach((fn) => fn(entries));
}

export function initLibrary(builtins = []) {
  entries = [];

  for (const b of builtins) {
    entries.push({
      id: b.id || uid("lib"),
      name: b.name,
      src: b.src,
      isBlob: false
    });
  }

  try {
    const raw = localStorage.getItem(PERSIST_KEY);
    if (raw) {
      const stored = JSON.parse(raw);
      for (const s of stored) {
        if (entries.some((e) => e.src === s.src)) continue;
        entries.push({ ...s, isBlob: false });
      }
    }
  } catch (e) {
    console.warn("Library load failed", e);
  }

  emit();
}

export function listLibrary() {
  return entries.slice();
}

export function findLibrary(id) {
  return entries.find((e) => e.id === id);
}

export function addLibraryFile(file) {
  const blobUrl = URL.createObjectURL(file);
  const entry = {
    id: uid("lib"),
    name: file.name.replace(/\.glb$/i, ""),
    src: blobUrl,
    isBlob: true
  };
  entries.push(entry);
  emit();
  return entry;
}

export function addLibraryUrl(name, src) {
  const entry = { id: uid("lib"), name, src, isBlob: false };
  entries.push(entry);
  persist();
  emit();
  return entry;
}

export function removeLibrary(id) {
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return;
  const [removed] = entries.splice(idx, 1);
  if (removed.isBlob) {
    try {
      URL.revokeObjectURL(removed.src);
    } catch (_) {}
  } else {
    persist();
  }
  emit();
}

export function onLibraryChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
