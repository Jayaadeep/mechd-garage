import { BRAND } from '../brand';
import type {
  CatalogManifest,
  EngineSpec,
  ModelAsset,
  VehicleArchetypeId,
  VehicleIndexItem,
  VehicleSpec,
} from './schemas';
import type {
  EngineConfig,
  PaintablePartId,
  PartAppearance,
  VehicleConfig,
} from '../store/useStudioStore';

export interface TopDesignPreset {
  id: string;
  vehicleId: string;
  name: string;
  make: string;
  model: string;
  yearStart: number | null;
  yearEnd: number | null;
  era: string;
  country: string;
  bodyClass: string;
  category:
    | 'Hypercar & Race'
    | 'Sports & JDM'
    | 'Classic & Muscle'
    | 'Everyday & SUV'
    | 'EV & Future'
    | 'Utility & 2-Wheel';
  archetype: VehicleArchetypeId;
  drivetrain: string;
  fuelType: string;
  engineSummary: string;
  engineRef: string | null;
  suspensionType: string;
  tyreSize: string;
  sourceLabel: string;
  sourceUrl: string;
  hasOfficialDims: boolean;
  dims: {
    wheelbaseM: number;
    lengthM: number;
    widthM: number;
    heightM: number;
    trackM: number;
    cd: number;
  };
  engine: EngineConfig;
  vehicle: VehicleConfig;
  paint: Record<PaintablePartId, PartAppearance>;
}

const DB_NAME = BRAND.storageKeys.catalogDb;
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_SHARDS = 'shards';

let memoryManifest: CatalogManifest | null = null;
let memoryIndex: VehicleIndexItem[] | null = null;
let memoryEngines: EngineSpec[] | null = null;
let memoryTopDesigns: TopDesignPreset[] | null = null;
let memoryCc0Models: ModelAsset[] | null = null;
const memoryShards = new Map<string, Map<string, VehicleSpec>>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV);
      if (!db.objectStoreNames.contains(STORE_SHARDS)) db.createObjectStore(STORE_SHARDS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSet<T>(storeName: string, key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB quota/private-mode errors; in-memory cache still holds values
  }
}

export async function getCatalogManifest(): Promise<CatalogManifest> {
  if (memoryManifest) return memoryManifest;
  const res = await fetch('/catalog/manifest.json');
  if (!res.ok) throw new Error(`Failed to fetch manifest (${res.status})`);
  const manifest = (await res.json()) as CatalogManifest;
  memoryManifest = manifest;

  const cachedStamp = await idbGet<string>(STORE_KV, 'manifest_stamp');
  if (cachedStamp !== manifest.generatedAt) {
    // Clear stale shards when build stamp updates
    try {
      const db = await openDb();
      await new Promise<void>((resolve) => {
        const tx = db.transaction([STORE_KV, STORE_SHARDS], 'readwrite');
        tx.objectStore(STORE_KV).clear();
        tx.objectStore(STORE_SHARDS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore
    }
    await idbSet(STORE_KV, 'manifest_stamp', manifest.generatedAt);
  }
  await idbSet(STORE_KV, 'manifest', manifest);
  return manifest;
}

export async function getVehicleIndex(): Promise<VehicleIndexItem[]> {
  if (memoryIndex) return memoryIndex;
  await getCatalogManifest();
  const cached = await idbGet<VehicleIndexItem[]>(STORE_KV, 'index');
  if (cached && cached.length > 0) {
    memoryIndex = cached;
    return cached;
  }
  const res = await fetch('/catalog/index.json');
  if (!res.ok) throw new Error(`Failed to fetch catalog index (${res.status})`);
  const items = (await res.json()) as VehicleIndexItem[];
  memoryIndex = items;
  void idbSet(STORE_KV, 'index', items);
  return items;
}

export async function getEnginesCatalog(): Promise<EngineSpec[]> {
  if (memoryEngines) return memoryEngines;
  await getCatalogManifest();
  const cached = await idbGet<EngineSpec[]>(STORE_KV, 'engines');
  if (cached && cached.length > 0) {
    memoryEngines = cached;
    return cached;
  }
  const res = await fetch('/catalog/engines.json');
  if (!res.ok) throw new Error(`Failed to fetch engines catalog (${res.status})`);
  const engines = (await res.json()) as EngineSpec[];
  memoryEngines = engines;
  void idbSet(STORE_KV, 'engines', engines);
  return engines;
}

export async function getVehicleShard(shardId: string): Promise<Map<string, VehicleSpec>> {
  const mem = memoryShards.get(shardId);
  if (mem) return mem;

  const cachedArr = await idbGet<VehicleSpec[]>(STORE_SHARDS, shardId);
  if (cachedArr) {
    const map = new Map(cachedArr.map((v) => [v.id, v]));
    memoryShards.set(shardId, map);
    return map;
  }

  const res = await fetch(`/catalog/vehicles/${shardId}.json`);
  if (!res.ok) throw new Error(`Failed to load vehicle shard ${shardId} (${res.status})`);
  const arr = (await res.json()) as VehicleSpec[];
  const map = new Map(arr.map((v) => [v.id, v]));
  memoryShards.set(shardId, map);
  void idbSet(STORE_SHARDS, shardId, arr);
  return map;
}

export async function getTopDesigns(): Promise<TopDesignPreset[]> {
  if (memoryTopDesigns) return memoryTopDesigns;
  await getCatalogManifest();
  const cached = await idbGet<TopDesignPreset[]>(STORE_KV, 'top_designs');
  if (cached && cached.length > 0) {
    memoryTopDesigns = cached;
    return cached;
  }
  const res = await fetch('/catalog/top_designs.json');
  if (!res.ok) throw new Error(`Failed to fetch top designs (${res.status})`);
  const list = (await res.json()) as TopDesignPreset[];
  memoryTopDesigns = list;
  void idbSet(STORE_KV, 'top_designs', list);
  return list;
}

export async function getBundledCc0Models(): Promise<ModelAsset[]> {
  if (memoryCc0Models) return memoryCc0Models;
  const res = await fetch('/models/cc0/models.json');
  if (!res.ok) return [];
  const arr = (await res.json()) as ModelAsset[];
  memoryCc0Models = arr;
  return arr;
}

export async function getVehicleById(id: string, shardId: string): Promise<VehicleSpec | null> {
  const map = await getVehicleShard(shardId);
  return map.get(id) ?? null;
}
