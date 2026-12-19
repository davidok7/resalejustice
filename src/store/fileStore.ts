/**
 * IndexedDB store for evidence files. Everything stays on this device —
 * nothing is uploaded anywhere.
 */

export interface StoredFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
  thumbDataUrl?: string;
  pdfImageDataUrl?: string;
}

const DB_NAME = 'rj-files';
const STORE = 'files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('indexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('indexedDB open failed'));
      req.onblocked = () => reject(new Error('indexedDB blocked'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function putStoredFile(file: StoredFile): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(file);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('write failed'));
      tx.onabort = () => reject(tx.error ?? new Error('write aborted'));
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function getStoredFile(id: string): Promise<StoredFile | null> {
  try {
    const db = await openDb();
    const result = await new Promise<StoredFile | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve((req.result as StoredFile | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deleteStoredFile(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore — nothing to clean up
  }
}
