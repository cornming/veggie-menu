const DB_NAME = 'veggie_menu_media_v1';
const STORE_NAME = 'dish_images';
const DB_VERSION = 1;

interface DishImageRecord {
  dishId: string;
  dataUrl: string;
  updatedAt: string;
}

const memoryFallback = new Map<string, string>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'dishId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveDishImage(dishId: string, dataUrl: string): Promise<void> {
  if (!dishId || !dataUrl) return;
  memoryFallback.set(dishId, dataUrl);

  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: DishImageRecord = {
        dishId,
        dataUrl,
        updatedAt: new Date().toISOString(),
      };
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadDishImage(dishId: string): Promise<string | null> {
  if (!dishId) return null;
  const db = await openDb();
  if (!db) {
    return memoryFallback.get(dishId) ?? null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(dishId);
      req.onsuccess = () => {
        const res = req.result as DishImageRecord | undefined;
        db.close();
        resolve(res?.dataUrl ?? memoryFallback.get(dishId) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(memoryFallback.get(dishId) ?? null);
      };
    } catch {
      db.close();
      resolve(memoryFallback.get(dishId) ?? null);
    }
  });
}

export async function loadDishImages(dishIds: string[]): Promise<Record<string, string>> {
  const uniqueIds = Array.from(new Set(dishIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const out: Record<string, string> = {};
  const db = await openDb();
  if (!db) {
    for (const id of uniqueIds) {
      const val = memoryFallback.get(id);
      if (val) out[id] = val;
    }
    return out;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      let pending = uniqueIds.length;

      for (const id of uniqueIds) {
        const req = store.get(id);
        req.onsuccess = () => {
          const res = req.result as DishImageRecord | undefined;
          if (res?.dataUrl) {
            out[id] = res.dataUrl;
            memoryFallback.set(id, res.dataUrl);
          }
          pending -= 1;
          if (pending === 0) {
            db.close();
            resolve(out);
          }
        };
        req.onerror = () => {
          pending -= 1;
          if (pending === 0) {
            db.close();
            resolve(out);
          }
        };
      }

      tx.onerror = () => {
        db.close();
        resolve(out);
      };
    } catch {
      db.close();
      resolve(out);
    }
  });
}

export async function deleteDishImage(dishId: string): Promise<void> {
  if (!dishId) return;
  await deleteDishImages([dishId]);
}

export async function deleteDishImages(dishIds: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(dishIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  for (const id of uniqueIds) {
    memoryFallback.delete(id);
  }

  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of uniqueIds) {
        store.delete(id);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
