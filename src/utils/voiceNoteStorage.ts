/**
 * Stockage persistant des notes vocales audio via IndexedDB (avec repli gracieux en mémoire/localStorage).
 * Évite la saturation de localStorage et la perte des URL Blob après rechargement sur Android.
 */

const DB_NAME = 'afrinexia_call_voice_notes_db';
const DB_VERSION = 1;
const STORE_NAME = 'audio_blobs';

function openVoiceNoteDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveVoiceNoteAudioToIndexedDb(
  id: string,
  audioDataUrl: string
): Promise<boolean> {
  const db = await openVoiceNoteDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ id, audioDataUrl, savedAt: Date.now() });
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadAllVoiceNoteAudiosFromIndexedDb(): Promise<Record<string, string>> {
  const db = await openVoiceNoteDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const map: Record<string, string> = {};
        const rows = Array.isArray(req.result) ? req.result : [];
        for (const row of rows) {
          if (row && typeof row.id === 'string' && typeof row.audioDataUrl === 'string') {
            map[row.id] = row.audioDataUrl;
          }
        }
        db.close();
        resolve(map);
      };
      req.onerror = () => {
        db.close();
        resolve({});
      };
    } catch {
      db.close();
      resolve({});
    }
  });
}

export async function deleteVoiceNoteAudioFromIndexedDb(id: string): Promise<void> {
  const db = await openVoiceNoteDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
