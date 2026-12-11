import { BRAND } from '../brand';

/**
 * Legacy -> MechD storage migration.
 * Copies existing localStorage keys and IndexedDB object stores on first boot
 * so saved user builds, catalog caches, and imported CAD assets are never lost.
 */

const LOCAL_STORAGE_MIGRATIONS: [string, string][] = [
  ['mf_auth_session_v1', BRAND.storageKeys.authSession],
  ['mf_auth_users_v1', BRAND.storageKeys.authUsers],
  ['mf_projects_fallback_v1', BRAND.storageKeys.projectsFallback],
  ['mechforge_projects_fallback_v1', BRAND.storageKeys.projectsFallback],
  ['mechora_projects_fallback_v1', BRAND.storageKeys.projectsFallback],
  ['mf_tour_seen_v1', BRAND.storageKeys.tourDismissed],
  ['mf_tour_done_v1', BRAND.storageKeys.tourDismissed],
  ['mechora_catalog_favs_v1', BRAND.storageKeys.catalogFavs],
  ['mechora_sketchfab_token_v1', BRAND.storageKeys.sketchfabToken],
  ['mechora_sketchfab_auth_type_v1', BRAND.storageKeys.sketchfabAuthType],
];

const IDB_MIGRATIONS: { oldDb: string; newDb: string; stores: { name: string; keyPath?: string }[] }[] = [
  {
    oldDb: 'mechforge_projects_db',
    newDb: BRAND.storageKeys.projectsDb,
    stores: [{ name: 'projects', keyPath: 'id' }],
  },
  {
    oldDb: 'mechforge_catalog_db',
    newDb: BRAND.storageKeys.catalogDb,
    stores: [{ name: 'kv' }, { name: 'shards' }],
  },
  {
    oldDb: 'mechora_local_models_db',
    newDb: BRAND.storageKeys.localModelsDb,
    stores: [{ name: 'models', keyPath: 'id' }],
  },
];

function openDbIfExists(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(name);
    let upgraded = false;
    req.onupgradeneeded = () => {
      // Did not exist yet — abort clean creation so we don't leave empty legacy DBs behind
      upgraded = true;
      req.transaction?.abort();
    };
    req.onsuccess = () => {
      if (upgraded) {
        req.result.close();
        resolve(null);
      } else {
        resolve(req.result);
      }
    };
    req.onerror = () => resolve(null);
  });
}

function openTargetDb(
  name: string,
  stores: { name: string; keyPath?: string }[]
): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of stores) {
        if (!db.objectStoreNames.contains(s.name)) {
          db.createObjectStore(s.name, s.keyPath ? { keyPath: s.keyPath } : undefined);
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

function copyStoreRecords(
  src: IDBDatabase,
  dst: IDBDatabase,
  storeName: string,
  hasKeyPath: boolean
): Promise<void> {
  return new Promise((resolve) => {
    if (!src.objectStoreNames.contains(storeName) || !dst.objectStoreNames.contains(storeName)) {
      resolve();
      return;
    }
    const readTx = src.transaction(storeName, 'readonly');
    const srcStore = readTx.objectStore(storeName);
    const entries: { key: IDBValidKey; val: unknown }[] = [];

    const cursorReq = srcStore.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        entries.push({ key: cursor.key, val: cursor.value });
        cursor.continue();
      } else {
        if (entries.length === 0) {
          resolve();
          return;
        }
        const writeTx = dst.transaction(storeName, 'readwrite');
        const dstStore = writeTx.objectStore(storeName);
        for (const entry of entries) {
          if (hasKeyPath) {
            dstStore.put(entry.val);
          } else {
            dstStore.put(entry.val, entry.key);
          }
        }
        writeTx.oncomplete = () => resolve();
        writeTx.onerror = () => resolve();
      }
    };
    cursorReq.onerror = () => resolve();
  });
}

export function migrateLegacyStorageSync(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(BRAND.storageKeys.migrationFlag)) return;
    for (const [oldKey, newKey] of LOCAL_STORAGE_MIGRATIONS) {
      const existingNew = window.localStorage.getItem(newKey);
      const oldVal = window.localStorage.getItem(oldKey);
      if (oldVal !== null && existingNew === null) {
        window.localStorage.setItem(newKey, oldVal);
      }
    }
    window.localStorage.setItem(
      BRAND.storageKeys.migrationFlag,
      JSON.stringify({ migratedAt: new Date().toISOString(), status: 'complete' })
    );
  } catch {
    // Ignore private-mode storage restrictions
  }
}

export async function migrateLegacyIndexedDbs(): Promise<void> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return;
  try {
    const flagKey = `${BRAND.storageKeys.migrationFlag}_idb`;
    if (window.localStorage.getItem(flagKey) === '1') return;

    for (const item of IDB_MIGRATIONS) {
      const src = await openDbIfExists(item.oldDb);
      if (!src) continue;
      const dst = await openTargetDb(item.newDb, item.stores);
      if (dst) {
        for (const st of item.stores) {
          await copyStoreRecords(src, dst, st.name, Boolean(st.keyPath));
        }
        dst.close();
      }
      src.close();
    }
    window.localStorage.setItem(flagKey, '1');
  } catch {
    // Non-blocking background migration
  }
}
