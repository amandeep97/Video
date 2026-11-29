// Finished videos are too big for localStorage — keep them in IndexedDB,
// keyed by kit id, so a made video is still there when you come back to post.

const DB = 'reel_videos';
const STORE = 'videos';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { resolve(req?.result); db.close(); };
    t.onerror = () => { reject(t.error); db.close(); };
  });
}

export async function saveVideo(id, blob) {
  try { await tx('readwrite', s => s.put({ blob, savedAt: Date.now() }, id)); return true; } catch { return false; }
}

export async function loadVideo(id) {
  try { return (await tx('readonly', s => s.get(id)))?.blob || null; } catch { return null; }
}

export async function deleteVideo(id) {
  try { await tx('readwrite', s => { s.delete(`pics:${id}`); return s.delete(id); }); } catch {}
}

// Generic small records (e.g. in-progress pictures for a kit).
export async function saveItem(key, value) {
  try { await tx('readwrite', s => s.put(value, key)); return true; } catch { return false; }
}

export async function loadItem(key) {
  try { return (await tx('readonly', s => s.get(key))) ?? null; } catch { return null; }
}
