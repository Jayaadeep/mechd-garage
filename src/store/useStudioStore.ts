import { create } from 'zustand';

export type StudioMode = 'sketch' | 'paint' | 'dyno' | 'windtunnel';
export type ViewSubject = 'combined' | 'engine' | 'vehicle';
export type CameraPreset = 'iso' | 'side' | 'front' | 'top';
export type EngineLayout = 'inline4' | 'v6' | 'v8';
export type AspirationType = 'na' | 'turbo' | 'twin_turbo';
export type GearProfile = 'acceleration' | 'balanced' | 'top_speed_300';
export type FinishType = 'gloss' | 'metallic' | 'matte' | 'carbon' | 'brushed';

export type PaintablePartId =
  | 'body'
  | 'engineBlock'
  | 'valveCover'
  | 'aeroWing'
  | 'wheels'
  | 'calipers';

export interface PartAppearance {
  color: string;
  finish: FinishType;
}

export interface EngineConfig {
  layout: EngineLayout;
  boreMm: number;
  strokeMm: number;
  vAngleDeg: number;
  compressionRatio: number;
  aspiration: AspirationType;
  boostPsi: number;
  redlineRpm: number;
}

export interface VehicleConfig {
  noseHeight: number; // 0.25 (wedge) .. 0.65 (blunt)
  cabinRake: number; // 0.25 (sleek) .. 0.75 (upright)
  tailTaper: number; // 0.25 (boxy) .. 0.85 (teardrop)
  rideHeightMm: number; // 60 .. 160
  rearWingAngleDeg: number; // 0 .. 22
  chassisMassKg: number; // 850 .. 1800
  gearProfile: GearProfile;
  targetSpeedKmh: number;
}

export interface TelemetryPoint {
  t: number;
  speedKmh: number;
  rpm: number;
  powerHp: number;
  dragN: number;
}

export interface LiveTelemetry {
  t: number;
  rpm: number;
  torqueNm: number;
  powerKw: number;
  powerHp: number;
  speedKmh: number;
  gear: number;
  dragN: number;
  downforceN: number;
  wheelForceN: number;
  rollingN: number;
  accelMs2: number;
  coolantTempC: number;
  peakSpeedKmh: number;
  zeroTo100S: number | null;
  zeroTo200S: number | null;
  zeroToTargetS: number | null;
  reachedTarget: boolean;
  bottleneck: string;
  history: TelemetryPoint[];
}

export interface BuildSnapshot {
  engine: EngineConfig;
  vehicle: VehicleConfig;
  paint: Record<PaintablePartId, PartAppearance>;
}

export interface StudioState {
  projectId: string | null;
  projectName: string;
  saveStatus: 'saved' | 'saving' | 'idle';

  // Shell & Panels (Phase 4)
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;
  leftPanelWidth: number;
  rightPanelWidth: number;
  commandPaletteOpen: boolean;
  shortcutsOpen: boolean;
  compareOpen: boolean;
  tourOpen: boolean;

  // Undo / Redo History
  past: BuildSnapshot[];
  future: BuildSnapshot[];

  mode: StudioMode;
  subject: ViewSubject;
  cameraPreset: CameraPreset;
  cameraNonce: number;
  showXray: boolean;
  showDimensions: boolean;
  showHiddenLines: boolean;
  showCfdHeatmap: boolean;
  audioEnabled: boolean;
  selectedPart: PaintablePartId;

  engine: EngineConfig;
  vehicle: VehicleConfig;
  paint: Record<PaintablePartId, PartAppearance>;

  // Live simulation controls
  simRunning: boolean;
  throttle: number; // 0..1
  manualRpm: number;
  dynoAutoSweep: boolean;

  // Live telemetry updated by Web Worker
  telemetry: LiveTelemetry;

  // Actions
  setMode: (mode: StudioMode) => void;
  setSubject: (subject: ViewSubject) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setShowXray: (xray: boolean) => void;
  setShowDimensions: (show: boolean) => void;
  setShowHiddenLines: (show: boolean) => void;
  setShowCfdHeatmap: (show: boolean) => void;
  setAudioEnabled: (enabled: boolean) => void;
  setSelectedPart: (part: PaintablePartId) => void;
  updateEngine: (patch: Partial<EngineConfig>) => void;
  updateVehicle: (patch: Partial<VehicleConfig>) => void;
  updatePartPaint: (part: PaintablePartId, patch: Partial<PartAppearance>) => void;
  setSimRunning: (running: boolean) => void;
  setThrottle: (throttle: number) => void;
  setManualRpm: (rpm: number) => void;
  setDynoAutoSweep: (auto: boolean) => void;
  setTelemetry: (next: LiveTelemetry) => void;
  applyPreset: (preset: 'aero300' | 'trackV8' | 'ecoInline4') => void;
  loadProjectSnapshot: (snap: {
    id: string;
    name: string;
    engine: EngineConfig;
    vehicle: VehicleConfig;
    paint: Record<PaintablePartId, PartAppearance>;
  }) => void;
  setProjectMeta: (patch: { projectName?: string; saveStatus?: 'saved' | 'saving' | 'idle' }) => void;
  setShellState: (patch: Partial<Pick<StudioState, 'leftPanelCollapsed' | 'rightPanelCollapsed' | 'leftPanelWidth' | 'rightPanelWidth' | 'commandPaletteOpen' | 'shortcutsOpen' | 'compareOpen' | 'tourOpen'>>) => void;
  undo: () => void;
  redo: () => void;
  resetSimulationTrigger: number;
  triggerSimReset: () => void;
}

export const INITIAL_TELEMETRY: LiveTelemetry = {
  t: 0,
  rpm: 1100,
  torqueNm: 0,
  powerKw: 0,
  powerHp: 0,
  speedKmh: 0,
  gear: 1,
  dragN: 0,
  downforceN: 0,
  wheelForceN: 0,
  rollingN: 0,
  accelMs2: 0,
  coolantTempC: 84,
  peakSpeedKmh: 0,
  zeroTo100S: null,
  zeroTo200S: null,
  zeroToTargetS: null,
  reachedTarget: false,
  bottleneck: 'Run test to measure aerodynamics & gearing',
  history: [],
};

const DEFAULT_PAINT: Record<PaintablePartId, PartAppearance> = {
  body: { color: '#0ea5e9', finish: 'metallic' },
  engineBlock: { color: '#94a3b8', finish: 'brushed' },
  valveCover: { color: '#dc2626', finish: 'gloss' },
  aeroWing: { color: '#1e293b', finish: 'carbon' },
  wheels: { color: '#334155', finish: 'metallic' },
  calipers: { color: '#f59e0b', finish: 'gloss' },
};

export const useStudioStore = create<StudioState>((set) => ({
  projectId: null,
  projectName: 'Untitled Build',
  saveStatus: 'idle',

  leftPanelCollapsed: false,
  rightPanelCollapsed: false,
  leftPanelWidth: 288,
  rightPanelWidth: 304,
  commandPaletteOpen: false,
  shortcutsOpen: false,
  compareOpen: false,
  tourOpen: false,

  past: [],
  future: [],

  mode: 'sketch',
  subject: 'combined',
  cameraPreset: 'iso',
  cameraNonce: 0,
  showXray: true,
  showDimensions: true,
  showHiddenLines: false,
  showCfdHeatmap: false,
  audioEnabled: false,
  selectedPart: 'body',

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
    rideHeightMm: 85,
    rearWingAngleDeg: 6,
    chassisMassKg: 1280,
    gearProfile: 'top_speed_300',
    targetSpeedKmh: 300,
  },

  paint: DEFAULT_PAINT,

  simRunning: true,
  throttle: 1.0,
  manualRpm: 3500,
  dynoAutoSweep: true,

  telemetry: INITIAL_TELEMETRY,
  resetSimulationTrigger: 0,

  setMode: (mode) =>
    set((state) => {
      let subject = state.subject;
      let showXray = state.showXray;
      if (mode === 'dyno') {
        subject = 'engine';
        showXray = true;
      } else if (mode === 'windtunnel') {
        subject = 'vehicle';
        showXray = false;
      } else if (mode === 'paint') {
        showXray = false;
      } else if (mode === 'sketch') {
        showXray = true;
      }
      return {
        mode,
        subject,
        showXray,
        cameraPreset: 'iso',
        cameraNonce: state.cameraNonce + 1,
        simRunning: true,
        resetSimulationTrigger: state.resetSimulationTrigger + 1,
      };
    }),

  setSubject: (subject) => set((state) => ({ subject, cameraNonce: state.cameraNonce + 1 })),
  setCameraPreset: (cameraPreset) =>
    set((state) => ({ cameraPreset, cameraNonce: state.cameraNonce + 1 })),
  setShowXray: (showXray) => set({ showXray }),
  setShowDimensions: (showDimensions) => set({ showDimensions }),
  setShowHiddenLines: (showHiddenLines) => set({ showHiddenLines }),
  setShowCfdHeatmap: (showCfdHeatmap) => set({ showCfdHeatmap }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
  setSelectedPart: (selectedPart) => set({ selectedPart }),

  updateEngine: (patch) =>
    set((state) => ({
      past: [
        ...state.past.slice(-29),
        { engine: state.engine, vehicle: state.vehicle, paint: state.paint },
      ],
      future: [],
      engine: { ...state.engine, ...patch },
    })),

  updateVehicle: (patch) =>
    set((state) => ({
      past: [
        ...state.past.slice(-29),
        { engine: state.engine, vehicle: state.vehicle, paint: state.paint },
      ],
      future: [],
      vehicle: { ...state.vehicle, ...patch },
    })),

  updatePartPaint: (part, patch) =>
    set((state) => ({
      past: [
        ...state.past.slice(-29),
        { engine: state.engine, vehicle: state.vehicle, paint: state.paint },
      ],
      future: [],
      paint: {
        ...state.paint,
        [part]: { ...state.paint[part], ...patch },
      },
    })),

  setSimRunning: (simRunning) => set({ simRunning }),
  setThrottle: (throttle) => set({ throttle }),
  setManualRpm: (manualRpm) => set({ manualRpm }),
  setDynoAutoSweep: (dynoAutoSweep) => set({ dynoAutoSweep }),
  setTelemetry: (telemetry) => set({ telemetry }),
  triggerSimReset: () =>
    set((state) => ({
      simRunning: true,
      resetSimulationTrigger: state.resetSimulationTrigger + 1,
    })),

  loadProjectSnapshot: (snap) =>
    set((state) => ({
      projectId: snap.id,
      projectName: snap.name,
      saveStatus: 'saved',
      past: [],
      future: [],
      engine: snap.engine,
      vehicle: snap.vehicle,
      paint: snap.paint,
      resetSimulationTrigger: state.resetSimulationTrigger + 1,
    })),

  setProjectMeta: (patch) => set((state) => ({ ...state, ...patch })),

  setShellState: (patch) => set((state) => ({ ...state, ...patch })),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const prev = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        future: [
          { engine: state.engine, vehicle: state.vehicle, paint: state.paint },
          ...state.future.slice(0, 29),
        ],
        engine: prev.engine,
        vehicle: prev.vehicle,
        paint: prev.paint,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        past: [
          ...state.past.slice(-29),
          { engine: state.engine, vehicle: state.vehicle, paint: state.paint },
        ],
        future: state.future.slice(1),
        engine: next.engine,
        vehicle: next.vehicle,
        paint: next.paint,
      };
    }),

  applyPreset: (preset) =>
    set((state) => {
      if (preset === 'aero300') {
        return {
          engine: {
            layout: 'v8',
            boreMm: 92,
            strokeMm: 82,
            vAngleDeg: 90,
            compressionRatio: 10.6,
            aspiration: 'twin_turbo',
            boostPsi: 15,
            redlineRpm: 8200,
          },
          vehicle: {
            noseHeight: 0.28,
            cabinRake: 0.30,
            tailTaper: 0.78,
            rideHeightMm: 78,
            rearWingAngleDeg: 4,
            chassisMassKg: 1240,
            gearProfile: 'top_speed_300',
            targetSpeedKmh: 300,
          },
          paint: {
            ...state.paint,
            body: { color: '#0284c7', finish: 'metallic' },
            aeroWing: { color: '#0f172a', finish: 'carbon' },
          },
          resetSimulationTrigger: state.resetSimulationTrigger + 1,
        };
      }
      if (preset === 'trackV8') {
        return {
          engine: {
            layout: 'v8',
            boreMm: 96,
            strokeMm: 76,
            vAngleDeg: 90,
            compressionRatio: 12.2,
            aspiration: 'na',
            boostPsi: 0,
            redlineRpm: 9000,
          },
          vehicle: {
            noseHeight: 0.36,
            cabinRake: 0.40,
            tailTaper: 0.60,
            rideHeightMm: 72,
            rearWingAngleDeg: 16,
            chassisMassKg: 1180,
            gearProfile: 'acceleration',
            targetSpeedKmh: 300,
          },
          paint: {
            ...state.paint,
            body: { color: '#dc2626', finish: 'gloss' },
            aeroWing: { color: '#111827', finish: 'carbon' },
          },
          resetSimulationTrigger: state.resetSimulationTrigger + 1,
        };
      }
      // ecoInline4
      return {
        engine: {
          layout: 'inline4',
          boreMm: 86,
          strokeMm: 86,
          vAngleDeg: 60,
          compressionRatio: 11.5,
          aspiration: 'turbo',
          boostPsi: 12,
          redlineRpm: 7400,
        },
        vehicle: {
          noseHeight: 0.42,
          cabinRake: 0.48,
          tailTaper: 0.52,
          rideHeightMm: 115,
          rearWingAngleDeg: 2,
          chassisMassKg: 1120,
          gearProfile: 'balanced',
          targetSpeedKmh: 300,
        },
        paint: {
          ...state.paint,
          body: { color: '#10b981', finish: 'metallic' },
          aeroWing: { color: '#1e293b', finish: 'matte' },
        },
        resetSimulationTrigger: state.resetSimulationTrigger + 1,
      };
    }),
}));
