import { BRAND } from '../brand';

/**
 * Private browser-only IndexedDB storage for:
 *  1) Student-uploaded local CAD models (.glb, .gltf, .stl, .obj) — never uploaded to any server.
 *  2) Cached Sketchfab GLB binaries downloaded by the authenticated user.
 */

export type LocalModelFormat = 'glb' | 'gltf' | 'stl' | 'obj';

export interface LocalModelMeta {
  id: string;
  name: string;
  format: LocalModelFormat;
  sizeBytes: number;
  createdAt: string;
  origin: 'user_local' | 'sketchfab_cache';
  sketchfabUid?: string;
  author?: string;
  authorUrl?: string;
  license?: string;
  licenseUrl?: string;
  pageUrl?: string;
  viewOnly?: boolean;
  wheelbaseM?: number;
  partTags?: Record<string, string>;
}

interface StoredModelRecord extends LocalModelMeta {
  data: ArrayBuffer;
}

const DB_NAME = BRAND.storageKeys.localModelsDb;
const DB_VERSION = 1;
const STORE_NAME = 'models';

const activeBlobUrls = new Map<string, string>();

function openModelsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function detectModelFormat(filename: string): LocalModelFormat | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.glb')) return 'glb';
  if (lower.endsWith('.gltf')) return 'gltf';
  if (lower.endsWith('.stl')) return 'stl';
  if (lower.endsWith('.obj')) return 'obj';
  return null;
}

export async function saveLocalModelFile(
  file: File,
  extra?: Partial<Pick<LocalModelMeta, 'wheelbaseM' | 'partTags'>>
): Promise<LocalModelMeta> {
  const format = detectModelFormat(file.name);
  if (!format) {
    throw new Error('Unsupported format. Please select a .glb, .gltf, .stl, or .obj file.');
  }
  const buffer = await file.arrayBuffer();
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: StoredModelRecord = {
    id,
    name: file.name,
    format,
    sizeBytes: buffer.byteLength,
    createdAt: new Date().toISOString(),
    origin: 'user_local',
    wheelbaseM: extra?.wheelbaseM,
    partTags: extra?.partTags ?? {},
    data: buffer,
  };
  const db = await openModelsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const { data: _omitted, ...meta } = record;
  return meta;
}

export async function cacheSketchfabBinary(
  uid: string,
  buffer: ArrayBuffer,
  meta: {
    title: string;
    author: string;
    authorUrl?: string;
    license: string;
    licenseUrl?: string;
    pageUrl: string;
    viewOnly: boolean;
    format?: LocalModelFormat;
  }
): Promise<LocalModelMeta> {
  const id = `sf-${uid}`;
  const record: StoredModelRecord = {
    id,
    name: meta.title,
    format: meta.format ?? 'glb',
    sizeBytes: buffer.byteLength,
    createdAt: new Date().toISOString(),
    origin: 'sketchfab_cache',
    sketchfabUid: uid,
    author: meta.author,
    authorUrl: meta.authorUrl,
    license: meta.license,
    licenseUrl: meta.licenseUrl,
    pageUrl: meta.pageUrl,
    viewOnly: meta.viewOnly,
    data: buffer,
  };
  const db = await openModelsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const { data: _omitted, ...out } = record;
  return out;
}

export async function listLocalModels(): Promise<LocalModelMeta[]> {
  try {
    const db = await openModelsDb();
    return await new Promise<LocalModelMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = (req.result as StoredModelRecord[]).map(({ data: _d, ...meta }) => meta);
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getStoredModelRecord(id: string): Promise<StoredModelRecord | null> {
  const cleanId = id.startsWith('idb://') ? id.slice(6) : id;
  const db = await openModelsDb();
  return new Promise<StoredModelRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(cleanId);
    req.onsuccess = () => resolve((req.result as StoredModelRecord | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function updateLocalModelTags(id: string, partTags: Record<string, string>): Promise<void> {
  const cleanId = id.startsWith('idb://') ? id.slice(6) : id;
  const db = await openModelsDb();
  const existing = await getStoredModelRecord(cleanId);
  if (!existing) return;
  existing.partTags = partTags;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(existing);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteLocalModel(id: string): Promise<void> {
  const cleanId = id.startsWith('idb://') ? id.slice(6) : id;
  const prevUrl = activeBlobUrls.get(cleanId);
  if (prevUrl) {
    URL.revokeObjectURL(prevUrl);
    activeBlobUrls.delete(cleanId);
  }
  const db = await openModelsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(cleanId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Resolves `idb://<id>` into an object Blob URL (plus detected format) for Three.js loaders.
 */
export async function resolveIdbModelUrl(
  url: string
): Promise<{ objectUrl: string; format: LocalModelFormat; meta: LocalModelMeta } | null> {
  if (!url.startsWith('idb://')) return null;
  const cleanId = url.slice(6);
  const rec = await getStoredModelRecord(cleanId);
  if (!rec) return null;
  let blobUrl = activeBlobUrls.get(cleanId);
  if (!blobUrl) {
    const mime =
      rec.format === 'glb'
        ? 'model/gltf-binary'
        : rec.format === 'gltf'
          ? 'model/gltf+json'
          : 'application/octet-stream';
    blobUrl = URL.createObjectURL(new Blob([rec.data], { type: mime }));
    activeBlobUrls.set(cleanId, blobUrl);
  }
  const { data: _omitted, ...meta } = rec;
  return { objectUrl: blobUrl, format: rec.format, meta };
}
