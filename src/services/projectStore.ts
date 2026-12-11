import type {
  EngineConfig,
  PaintablePartId,
  PartAppearance,
  VehicleConfig,
} from '../store/useStudioStore';

export type ProjectTemplateId =
  | 'track_hypercar'
  | 'streamliner'
  | 'hill_climb'
  | 'blank';

export interface ProjectRecord {
  id: string;
  userId: string;
  name: string;
  templateId: ProjectTemplateId | 'custom';
  thumbnailDataUrl?: string;
  engine: EngineConfig;
  vehicle: VehicleConfig;
  paint: Record<PaintablePartId, PartAppearance>;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTemplateSpec {
  id: ProjectTemplateId;
  name: string;
  tagline: string;
  engine: EngineConfig;
  vehicle: VehicleConfig;
  paint: Record<PaintablePartId, PartAppearance>;
}

const DEFAULT_WHEELS_CALIPERS: Pick<
  Record<PaintablePartId, PartAppearance>,
  'engineBlock' | 'wheels' | 'calipers'
> = {
  engineBlock: { color: '#94a3b8', finish: 'brushed' },
  wheels: { color: '#334155', finish: 'metallic' },
  calipers: { color: '#f59e0b', finish: 'gloss' },
};

export const PROJECT_TEMPLATES: ProjectTemplateSpec[] = [
  {
    id: 'track_hypercar',
    name: 'Track Hypercar',
    tagline: '4.36L Twin-Turbo V8 · Balanced 300+ km/h aero',
    engine: {
      layout: 'v8',
      boreMm: 92,
      strokeMm: 82,
      vAngleDeg: 90,
      compressionRatio: 10.8,
      aspiration: 'twin_turbo',
      boostPsi: 14,
      redlineRpm: 8200,
    },
    vehicle: {
      noseHeight: 0.30,
      cabinRake: 0.34,
      tailTaper: 0.72,
      rideHeightMm: 82,
      rearWingAngleDeg: 6,
      chassisMassKg: 1260,
      gearProfile: 'top_speed_300',
      targetSpeedKmh: 300,
    },
    paint: {
      ...DEFAULT_WHEELS_CALIPERS,
      body: { color: '#0ea5e9', finish: 'metallic' },
      valveCover: { color: '#dc2626', finish: 'gloss' },
      aeroWing: { color: '#1e293b', finish: 'carbon' },
    },
  },
  {
    id: 'streamliner',
    name: 'Streamliner',
    tagline: 'Ultra-low Cd 0.19 · Salt-flat speed wedge',
    engine: {
      layout: 'v6',
      boreMm: 90,
      strokeMm: 78,
      vAngleDeg: 60,
      compressionRatio: 10.5,
      aspiration: 'twin_turbo',
      boostPsi: 18,
      redlineRpm: 8600,
    },
    vehicle: {
      noseHeight: 0.25,
      cabinRake: 0.25,
      tailTaper: 0.85,
      rideHeightMm: 64,
      rearWingAngleDeg: 1,
      chassisMassKg: 1140,
      gearProfile: 'top_speed_300',
      targetSpeedKmh: 340,
    },
    paint: {
      ...DEFAULT_WHEELS_CALIPERS,
      body: { color: '#e2e8f0', finish: 'brushed' },
      valveCover: { color: '#0ea5e9', finish: 'metallic' },
      aeroWing: { color: '#0f172a', finish: 'carbon' },
    },
  },
  {
    id: 'hill_climb',
    name: 'Hill-Climb Beast',
    tagline: '9000 RPM V8 · High-downforce short gearing',
    engine: {
      layout: 'v8',
      boreMm: 98,
      strokeMm: 74,
      vAngleDeg: 90,
      compressionRatio: 12.4,
      aspiration: 'na',
      boostPsi: 0,
      redlineRpm: 9200,
    },
    vehicle: {
      noseHeight: 0.34,
      cabinRake: 0.38,
      tailTaper: 0.62,
      rideHeightMm: 70,
      rearWingAngleDeg: 19,
      chassisMassKg: 1090,
      gearProfile: 'acceleration',
      targetSpeedKmh: 260,
    },
    paint: {
      ...DEFAULT_WHEELS_CALIPERS,
      body: { color: '#f97316', finish: 'gloss' },
      valveCover: { color: '#f59e0b', finish: 'metallic' },
      aeroWing: { color: '#111827', finish: 'carbon' },
    },
  },
  {
    id: 'blank',
    name: 'Blank',
    tagline: 'Clean 2.0L Inline-4 baseline for custom engineering',
    engine: {
      layout: 'inline4',
      boreMm: 86,
      strokeMm: 86,
      vAngleDeg: 60,
      compressionRatio: 10.5,
      aspiration: 'na',
      boostPsi: 0,
      redlineRpm: 7200,
    },
    vehicle: {
      noseHeight: 0.42,
      cabinRake: 0.45,
      tailTaper: 0.50,
      rideHeightMm: 105,
      rearWingAngleDeg: 4,
      chassisMassKg: 1220,
      gearProfile: 'balanced',
      targetSpeedKmh: 240,
    },
    paint: {
      ...DEFAULT_WHEELS_CALIPERS,
      body: { color: '#f8fafc', finish: 'matte' },
      valveCover: { color: '#334155', finish: 'brushed' },
      aeroWing: { color: '#1e293b', finish: 'matte' },
    },
  },
];

const DB_NAME = 'mechforge_projects_db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const FALLBACK_KEY = 'mf_projects_fallback_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('userId', 'userId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readFallback(): ProjectRecord[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as ProjectRecord[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(items: ProjectRecord[]) {
  localStorage.setItem(FALLBACK_KEY, JSON.stringify(items));
}

export async function listProjects(userId: string): Promise<ProjectRecord[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index('userId');
      const req = idx.getAll(userId);
      req.onsuccess = () => resolve((req.result as ProjectRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readFallback().filter((p) => p.userId === userId);
  }
}

export async function getProjectById(id: string): Promise<ProjectRecord | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as ProjectRecord) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readFallback().find((p) => p.id === id) ?? null;
  }
}

export async function saveProject(project: ProjectRecord): Promise<ProjectRecord> {
  const next: ProjectRecord = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(next);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return next;
  } catch {
    const existing = readFallback().filter((p) => p.id !== next.id);
    writeFallback([next, ...existing]);
    return next;
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeFallback(readFallback().filter((p) => p.id !== id));
  }
}

export async function createProjectFromTemplate(
  userId: string,
  templateId: ProjectTemplateId,
  customName?: string
): Promise<ProjectRecord> {
  const tpl =
    PROJECT_TEMPLATES.find((t) => t.id === templateId) ?? PROJECT_TEMPLATES[0];
  const now = new Date().toISOString();
  const project: ProjectRecord = {
    id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    name: customName?.trim() || `${tpl.name} #${Math.floor(10 + Math.random() * 89)}`,
    templateId: tpl.id,
    engine: structuredClone(tpl.engine),
    vehicle: structuredClone(tpl.vehicle),
    paint: structuredClone(tpl.paint),
    createdAt: now,
    updatedAt: now,
  };
  return saveProject(project);
}

export async function seedStarterProjectsIfEmpty(
  userId: string
): Promise<ProjectRecord[]> {
  const existing = await listProjects(userId);
  if (existing.length > 0) return existing;

  const seeded = await Promise.all([
    createProjectFromTemplate(userId, 'track_hypercar', 'Forge Arc 300'),
    createProjectFromTemplate(userId, 'hill_climb', 'Apex Hill-Climb V8'),
  ]);
  return seeded;
}

export function exportProjectJson(project: ProjectRecord) {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mechora.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
