import * as THREE from 'three';
import { computeDisplacementCc, getCylinderCount } from '../../simulation/engineMath';
import type { EngineConfig, VehicleConfig } from '../../store/useStudioStore';

export interface ExplodedPartMeta {
  id: string;
  label: string;
  chipLabel: string;
  color: string;
  vector: [number, number, number];
  stagger: [number, number];
  material: string;
  estimated: boolean;
  computeMassKg: (engine: EngineConfig, vehicle: VehicleConfig) => number;
  getKeyValue: (engine: EngineConfig, vehicle: VehicleConfig) => string;
}

export function easeOutExpo(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -10 * t);
}

export function getStaggeredExplodeFactor(progress: number, stagger: [number, number]): number {
  const [start, end] = stagger;
  const span = Math.max(0.01, end - start);
  const local = Math.min(1, Math.max(0, (progress - start) / span));
  return easeOutExpo(local);
}

function estimateEngineTotalMassKg(engine: EngineConfig): number {
  const cyl = getCylinderCount(engine.layout);
  const dispL = computeDisplacementCc(engine) / 1000;
  const turboKg = engine.aspiration === 'twin_turbo' ? 24 : engine.aspiration === 'turbo' ? 14 : 0;
  return Math.round(58 + dispL * 24 + cyl * 5.2 + turboKg);
}

// ============================================================
// (A) FORGE ARC HYPERCAR EXPLODED ASSEMBLY
// ============================================================
export const CAR_EXPLODED_PARTS: Record<string, ExplodedPartMeta> = {
  monocoque: {
    id: 'monocoque',
    label: 'Carbon Monocoque',
    chipLabel: 'Monocoque',
    color: '#D94432',
    vector: [0, 0.24, 0],
    stagger: [0.0, 0.55],
    material: 'CFRP Prepreg Tub',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * 0.29),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * 0.29)} kg`,
  },
  nose_blade: {
    id: 'nose_blade',
    label: 'Split Nose & LED Blade',
    chipLabel: 'Split Nose',
    color: '#E07A38',
    vector: [0, 0.14, 1.45],
    stagger: [0.05, 0.62],
    material: 'CFRP / Polycarbonate',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * (0.032 + v.noseHeight * 0.018)),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * (0.032 + v.noseHeight * 0.018))} kg`,
  },
  canopy: {
    id: 'canopy',
    label: 'Teardrop Canopy & Halo',
    chipLabel: 'Canopy & Halo',
    color: '#2E7D8C',
    vector: [0, 1.32, 0.08],
    stagger: [0.04, 0.60],
    material: 'Laminated Glass / Ti-6Al-4V',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * (0.045 + v.cabinRake * 0.012)),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * (0.045 + v.cabinRake * 0.012))} kg`,
  },
  cockpit: {
    id: 'cockpit',
    label: 'Driver Cell & Seat',
    chipLabel: 'Driver Cell',
    color: '#7A6F9B',
    vector: [0, 0.68, 0.18],
    stagger: [0.16, 0.72],
    material: 'Aramid / Kevlar Tub',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * 0.052),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * 0.052)} kg`,
  },
  front_wing: {
    id: 'front_wing',
    label: 'Front NACA Splitter',
    chipLabel: 'Front Wing',
    color: '#C98A2C',
    vector: [0, -0.22, 2.25],
    stagger: [0.10, 0.68],
    material: 'High-Modulus Carbon',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * 0.028),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * 0.028)} kg`,
  },
  rear_wing: {
    id: 'rear_wing',
    label: 'Swan-Neck Rear Wing',
    chipLabel: 'Rear Wing',
    color: '#3B6E8C',
    vector: [0, 1.02, -1.68],
    stagger: [0.08, 0.65],
    material: 'Hollow Carbon Aerofoil',
    estimated: true,
    computeMassKg: (_, v) => Math.round(24 + v.rearWingAngleDeg * 0.45),
    getKeyValue: (_, v) => `${v.rearWingAngleDeg}° · ${Math.round(24 + v.rearWingAngleDeg * 0.45)} kg`,
  },
  diffuser: {
    id: 'diffuser',
    label: 'Venturi Floor & Diffuser',
    chipLabel: 'Venturi Floor',
    color: '#5B7F5E',
    vector: [0, -0.48, -1.35],
    stagger: [0.14, 0.74],
    material: 'Honeycomb CFRP Plank',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * (0.055 + (1 - v.tailTaper) * 0.015)),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * 0.058)} kg`,
  },
  engine_bay: {
    id: 'engine_bay',
    label: 'Power Unit Core',
    chipLabel: 'Power Unit',
    color: '#B5483A',
    vector: [0, 0.84, -0.78],
    stagger: [0.22, 0.85],
    material: 'Al-Si Cast / Forged Steel',
    estimated: false,
    computeMassKg: (e) => estimateEngineTotalMassKg(e),
    getKeyValue: (e) => `${(computeDisplacementCc(e) / 1000).toFixed(2)} L · ${estimateEngineTotalMassKg(e)} kg`,
  },
  gearbox: {
    id: 'gearbox',
    label: '7-Spd Transaxle',
    chipLabel: 'Transaxle',
    color: '#8C6239',
    vector: [0, 0.18, -1.45],
    stagger: [0.28, 0.90],
    material: 'Magnesium Casing',
    estimated: true,
    computeMassKg: (_, v) => Math.round(52 + v.chassisMassKg * 0.015),
    getKeyValue: (_, v) => `${Math.round(52 + v.chassisMassKg * 0.015)} kg`,
  },
  exhaust: {
    id: 'exhaust',
    label: 'Titanium Exhaust',
    chipLabel: 'Exhaust',
    color: '#A14E73',
    vector: [0, 0.34, -2.28],
    stagger: [0.34, 0.95],
    material: 'Inconel 625 / Ti',
    estimated: true,
    computeMassKg: (e) => Math.round(14 + getCylinderCount(e.layout) * 1.4),
    getKeyValue: (e) => `${Math.round(14 + getCylinderCount(e.layout) * 1.4)} kg`,
  },
  suspension: {
    id: 'suspension',
    label: 'Pushrod Wishbones',
    chipLabel: 'Suspension',
    color: '#526B7A',
    vector: [0, -0.06, 0], // Individual corners expand along ±X locally
    stagger: [0.18, 0.78],
    material: 'Aero-Section Carbon',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * 0.065),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * 0.065)} kg`,
  },
  brake_assembly: {
    id: 'brake_assembly',
    label: 'Carbon-Ceramic Brakes',
    chipLabel: 'Brakes',
    color: '#C75D2C',
    vector: [0.58, 0, 0], // Multiplied by corner side ±1
    stagger: [0.24, 0.84],
    material: 'C/SiC Rotor · 6-Pot Al',
    estimated: true,
    computeMassKg: (_, v) => Math.round(v.chassisMassKg * 0.044),
    getKeyValue: (_, v) => `${Math.round(v.chassisMassKg * 0.044)} kg`,
  },
  wheel_rim: {
    id: 'wheel_rim',
    label: 'Forged 10-Spoke Rims',
    chipLabel: 'Forged Rim',
    color: '#46698B',
    vector: [1.08, 0, 0], // Multiplied by corner side ±1
    stagger: [0.30, 0.92],
    material: 'Forged Mg-Al Alloy',
    estimated: true,
    computeMassKg: () => 38,
    getKeyValue: () => '38 kg',
  },
  wheel_tire: {
    id: 'wheel_tire',
    label: 'Grooved Track Tires',
    chipLabel: 'Track Tire',
    color: '#3B3936',
    vector: [1.62, 0, 0], // Multiplied by corner side ±1
    stagger: [0.38, 1.0],
    material: 'Silica Semi-Slick Rubber',
    estimated: true,
    computeMassKg: () => 46,
    getKeyValue: () => '46 kg',
  },
};

export const CAR_SUMMARY_ORDER = [
  'monocoque',
  'engine_bay',
  'suspension',
  'gearbox',
  'diffuser',
  'cockpit',
  'brake_assembly',
  'canopy',
  'wheel_tire',
  'nose_blade',
  'wheel_rim',
  'front_wing',
  'rear_wing',
  'exhaust',
] as const;

// Anchor focus order in overlay (keeps floating labels crisp & uncluttered on full car)
export const CAR_LABEL_ORDER = [
  'canopy',
  'nose_blade',
  'front_wing',
  'monocoque',
  'engine_bay',
  'rear_wing',
  'gearbox',
  'exhaust',
  'diffuser',
  'brake_assembly',
  'wheel_rim',
  'wheel_tire',
] as const;

// ============================================================
// (B) ENGINE POWER UNIT EXPLODED ASSEMBLY
// ============================================================
export const ENGINE_EXPLODED_PARTS: Record<string, ExplodedPartMeta> = {
  block: {
    id: 'block',
    label: 'Cylinder Block',
    chipLabel: 'Block',
    color: '#4A4744',
    vector: [0, 0, 0],
    stagger: [0.0, 0.3],
    material: '356-T6 Cast Aluminum',
    estimated: false,
    computeMassKg: (e) => Math.round(24 + computeDisplacementCc(e) * 0.0085),
    getKeyValue: (e) => `${computeDisplacementCc(e).toLocaleString()} cm³`,
  },
  oil_pan: {
    id: 'oil_pan',
    label: 'Dry-Sump Pan',
    chipLabel: 'Oil Pan',
    color: '#7A6F9B',
    vector: [0, -0.28, 0],
    stagger: [0.05, 0.55],
    material: 'Baffled Mg Alloy',
    estimated: true,
    computeMassKg: (e) => Math.round(4.5 + getCylinderCount(e.layout) * 0.45),
    getKeyValue: (e) => `${(4.5 + getCylinderCount(e.layout) * 0.45).toFixed(1)} kg`,
  },
  crankshaft: {
    id: 'crankshaft',
    label: 'Billet Crankshaft',
    chipLabel: 'Crankshaft',
    color: '#D94432',
    vector: [0, -0.15, 0.16],
    stagger: [0.15, 0.72],
    material: '4340 Chromoly Steel',
    estimated: false,
    computeMassKg: (e) => Math.round(9 + getCylinderCount(e.layout) * 1.4 + (e.strokeMm - 70) * 0.12),
    getKeyValue: (e) => `Stroke ${e.strokeMm} mm`,
  },
  flywheel: {
    id: 'flywheel',
    label: 'Ring-Gear Flywheel',
    chipLabel: 'Flywheel',
    color: '#526B7A',
    vector: [0, -0.04, -0.34],
    stagger: [0.12, 0.68],
    material: '6061-T6 / CrMo Ring',
    estimated: true,
    computeMassKg: () => 5.8,
    getKeyValue: () => '5.8 kg',
  },
  con_rods: {
    id: 'con_rods',
    label: 'Connecting Rods',
    chipLabel: 'Con-Rods',
    color: '#C98A2C',
    vector: [0, 0.12, 0], // Fans outward by bank angle in EngineAssembly
    stagger: [0.24, 0.80],
    material: 'Forged Ti-6Al-4V',
    estimated: false,
    computeMassKg: (e) => Number((getCylinderCount(e.layout) * 0.48).toFixed(1)),
    getKeyValue: (e) => `${Math.round(e.strokeMm * 1.65)} mm L`,
  },
  pistons: {
    id: 'pistons',
    label: 'Forged Pistons',
    chipLabel: 'Pistons',
    color: '#E07A38',
    vector: [0, 0.25, 0],
    stagger: [0.30, 0.86],
    material: '2618 Forged Al',
    estimated: false,
    computeMassKg: (e) => Number((getCylinderCount(e.layout) * (0.32 + (e.boreMm - 75) * 0.008)).toFixed(1)),
    getKeyValue: (e) => `Ø ${e.boreMm} mm`,
  },
  cyl_head: {
    id: 'cyl_head',
    label: 'DOHC Cylinder Heads',
    chipLabel: 'Cyl Heads',
    color: '#3B6E8C',
    vector: [0, 0.42, 0],
    stagger: [0.12, 0.70],
    material: 'CNC Ported A356 Al',
    estimated: true,
    computeMassKg: (e) => Math.round(12 + getCylinderCount(e.layout) * 2.1),
    getKeyValue: (e) => `CR ${e.compressionRatio.toFixed(1)}:1`,
  },
  camshafts: {
    id: 'camshafts',
    label: '0.5× Camshafts',
    chipLabel: 'Camshafts',
    color: '#2E7D8C',
    vector: [0, 0.56, 0.08],
    stagger: [0.22, 0.82],
    material: 'Hollow Chilled Iron',
    estimated: true,
    computeMassKg: (e) => Number((e.layout === 'inline4' ? 4.2 : 8.4).toFixed(1)),
    getKeyValue: (e) => `${e.redlineRpm} rpm max`,
  },
  valves: {
    id: 'valves',
    label: 'Valvetrain & Covers',
    chipLabel: 'Valvetrain',
    color: '#B5483A',
    vector: [0, 0.72, 0],
    stagger: [0.06, 0.62],
    material: 'Ti Valves / Mg Cover',
    estimated: true,
    computeMassKg: (e) => Number((3.4 + getCylinderCount(e.layout) * 0.45).toFixed(1)),
    getKeyValue: (e) => `${getCylinderCount(e.layout) * 4} valves`,
  },
  intake: {
    id: 'intake',
    label: 'Carbon Intake Plenum',
    chipLabel: 'Intake Plenum',
    color: '#5B7F5E',
    vector: [0, 0.92, 0],
    stagger: [0.0, 0.52],
    material: 'Autoclave CFRP',
    estimated: true,
    computeMassKg: (e) => Number((2.6 + getCylinderCount(e.layout) * 0.25).toFixed(1)),
    getKeyValue: (e) => `${(2.6 + getCylinderCount(e.layout) * 0.25).toFixed(1)} kg`,
  },
  exhaust_manifold: {
    id: 'exhaust_manifold',
    label: 'Exhaust Runners',
    chipLabel: 'Exhaust',
    color: '#8C6239',
    vector: [0.34, 0.18, 0],
    stagger: [0.18, 0.76],
    material: 'Thin-Wall Inconel',
    estimated: true,
    computeMassKg: (e) => Number((5.2 + getCylinderCount(e.layout) * 0.85).toFixed(1)),
    getKeyValue: (e) => `${getCylinderCount(e.layout)}-into-1`,
  },
  turbo: {
    id: 'turbo',
    label: 'Turbocharger Unit',
    chipLabel: 'Turbocharger',
    color: '#A14E73',
    vector: [0.50, 0.08, 0.14],
    stagger: [0.28, 0.94],
    material: 'Billet TiAl / Ni-Resist',
    estimated: true,
    computeMassKg: (e) => (e.aspiration === 'na' ? 0 : e.aspiration === 'twin_turbo' ? 17.6 : 9.4),
    getKeyValue: (e) => (e.aspiration === 'na' ? 'N/A' : `${e.boostPsi} PSI`),
  },
};

export const ENGINE_SUMMARY_ORDER = [
  'block',
  'cyl_head',
  'crankshaft',
  'turbo',
  'exhaust_manifold',
  'camshafts',
  'oil_pan',
  'flywheel',
  'valves',
  'pistons',
  'con_rods',
  'intake',
] as const;

export const ENGINE_LABEL_ORDER = [
  'intake',
  'valves',
  'camshafts',
  'cyl_head',
  'pistons',
  'con_rods',
  'crankshaft',
  'flywheel',
  'oil_pan',
  'block',
  'exhaust_manifold',
  'turbo',
] as const;

export interface AssemblyBreakdownItem {
  id: string;
  label: string;
  chipLabel: string;
  color: string;
  massKg: number;
  pct: number;
  keyValue: string;
  material: string;
  estimated: boolean;
}

export function computeAssemblyMassBreakdown(
  isEngineOnly: boolean,
  engine: EngineConfig,
  vehicle: VehicleConfig
): { totalMassKg: number; items: AssemblyBreakdownItem[] } {
  const catalog = isEngineOnly ? ENGINE_EXPLODED_PARTS : CAR_EXPLODED_PARTS;
  const order = isEngineOnly ? ENGINE_SUMMARY_ORDER : CAR_SUMMARY_ORDER;

  const raw = order
    .map((id) => {
      const meta = catalog[id];
      const massKg = meta.computeMassKg(engine, vehicle);
      return { meta, massKg };
    })
    .filter((entry) => entry.massKg > 0);

  const sumKg = raw.reduce((acc, r) => acc + r.massKg, 0);
  // Keep full-car sum aligned with vehicle curb mass by allocating balance into monocoque remainder if needed
  const targetTotal = isEngineOnly ? sumKg : vehicle.chassisMassKg;
  const scaleFactor = !isEngineOnly && sumKg > 0 ? targetTotal / sumKg : 1;

  const items: AssemblyBreakdownItem[] = raw.map(({ meta, massKg }) => {
    const adjMass = Math.round(massKg * scaleFactor * 10) / 10;
    return {
      id: meta.id,
      label: meta.label,
      chipLabel: meta.chipLabel,
      color: meta.color,
      massKg: adjMass,
      pct: targetTotal > 0 ? (adjMass / targetTotal) * 100 : 0,
      keyValue: meta.getKeyValue(engine, vehicle),
      material: meta.material,
      estimated: meta.estimated,
    };
  });

  return {
    totalMassKg: Math.round(targetTotal),
    items,
  };
}

/**
 * High-frequency mutable world anchor registry updated inside R3F useFrame,
 * consumed by the projected screen-space label overlay without React re-renders.
 */
export const sketchAnchorWorldMap = new Map<string, THREE.Vector3>();
