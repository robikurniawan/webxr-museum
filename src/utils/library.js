import { uid } from "./storage.js";
import {
  putBlob,
  deleteBlob,
  revokeBlobUrl,
  resolveSrc,
  isIdbRef,
  idbKeyFromRef
} from "./idb.js";

/**
 * Library holds .glb sources the user can place as items.
 * Each entry: { id, name, src, _url, isUploaded }
 *
 * - `src` is a persistent reference: `/assets/...` or `idb:lib-xxx`
 * - `_url` is the runtime object URL or path used by A-Frame
 * - Uploaded files are stored in IndexedDB and survive page reload
 */

let entries = [];
const listeners = new Set();

function emit() {
  listeners.forEach((fn) => fn(entries));
}

export async function initLibrary(builtins = []) {
  entries = [];

  for (const b of builtins) {
    const src = b.src;
    const resolved = await resolveSrc(src);
    entries.push({
      id: b.id || uid("lib"),
      name: b.name,
      src,
      _url: resolved || src,
      isUploaded: isIdbRef(src)
    });
  }

  emit();
}

export function listLibrary() {
  return entries.slice();
}

export function findLibrary(id) {
  return entries.find((e) => e.id === id);
}

export function getEntryUrl(entry) {
  return entry._url || entry.src;
}

export async function addLibraryFile(file) {
  const id = uid("lib");
  const key = `lib-${id}`;
  await putBlob(key, file);
  const url = await resolveSrc(`idb:${key}`);
  const entry = {
    id,
    name: file.name.replace(/\.glb$/i, ""),
    src: `idb:${key}`,
    _url: url,
    isUploaded: true
  };
  entries.push(entry);
  emit();
  return entry;
}

export function addLibraryUrl(name, src) {
  const entry = { id: uid("lib"), name, src, _url: src, isUploaded: false };
  entries.push(entry);
  emit();
  return entry;
}

export async function removeLibrary(id) {
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) return;
  const [removed] = entries.splice(idx, 1);
  if (isIdbRef(removed.src)) {
    const key = idbKeyFromRef(removed.src);
    revokeBlobUrl(key);
    try {
      await deleteBlob(key);
    } catch (e) {
      console.warn("[gallery] Gagal hapus blob library", e);
    }
  }
  emit();
}

export function onLibraryChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
