import fs from 'node:fs';
import path from 'node:path';
import type {
  CatalogManifest,
  EngineArchetypeId,
  VehicleArchetypeId,
  VehicleSpec,
} from '../src/catalog/schemas';
import { ARCHETYPE_BASELINES } from '../src/catalog/archetypes';
import type {
  AspirationType,
  EngineConfig,
  EngineLayout,
  FinishType,
  GearProfile,
  PaintablePartId,
  PartAppearance,
  VehicleConfig,
} from '../src/store/useStudioStore';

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

const ROOT = path.resolve(import.meta.dirname, '..');
const CATALOG_DIR = path.join(ROOT, 'public', 'catalog');

function categorizeArchetype(arch: VehicleArchetypeId, fuel: string): TopDesignPreset['category'] {
  if (
    arch === 'hypercar' ||
    arch === 'supercar' ||
    arch === 'open_wheel' ||
    arch === 'lmp_prototype' ||
    arch === 'gt_car' ||
    arch === 'dragster' ||
    arch === 'lsr_streamliner'
  ) {
    return 'Hypercar & Race';
  }
  if (
    arch === 'jdm_sports_1990s' ||
    arch === 'rally_car' ||
    arch === 'group_b_rally' ||
    arch === 'coupe' ||
    arch === 'roadster' ||
    arch === 'convertible' ||
    arch === 'hot_hatch_1980s'
  ) {
    return 'Sports & JDM';
  }
  if (
    arch === 'motor_tricycle_1886' ||
    arch === 'edwardian_tourer' ||
    arch === 'streamliner_1930s' ||
    arch === 'tailfin_1950s' ||
    arch === 'muscle_1960s' ||
    arch === 'wedge_1970s'
  ) {
    return 'Classic & Muscle';
  }
  if (fuel === 'ev' || fuel === 'phev' || fuel === 'hydrogen' || arch === 'ev_skateboard' || arch === 'solar_challenge') {
    return 'EV & Future';
  }
  if (
    arch === 'motorcycle' ||
    arch === 'sport_bike' ||
    arch === 'scooter' ||
    arch === 'bicycle' ||
    arch === 'three_wheeler' ||
    arch === 'quad_atv' ||
    arch === 'pickup' ||
    arch === 'van' ||
    arch === 'bus' ||
    arch === 'box_truck' ||
    arch === 'semi_tractor'
  ) {
    return 'Utility & 2-Wheel';
  }
  return 'Everyday & SUV';
}

const SIGNATURE_PALETTES: Array<{ body: string; finish: FinishType; caliper: string; valve: string }> = [
  { body: '#0ea5e9', finish: 'metallic', caliper: '#f59e0b', valve: '#dc2626' },
  { body: '#dc2626', finish: 'gloss', caliper: '#e2e8f0', valve: '#1e293b' },
  { body: '#e2e8f0', finish: 'metallic', caliper: '#ef4444', valve: '#0284c7' },
  { body: '#f97316', finish: 'gloss', caliper: '#1e293b', valve: '#f59e0b' },
  { body: '#10b981', finish: 'metallic', caliper: '#f59e0b', valve: '#334155' },
  { body: '#334155', finish: 'matte', caliper: '#f97316', valve: '#dc2626' },
  { body: '#f59e0b', finish: 'gloss', caliper: '#0f172a', valve: '#1e293b' },
  { body: '#1e293b', finish: 'carbon', caliper: '#38bdf8', valve: '#0ea5e9' },
  { body: '#6366f1', finish: 'metallic', caliper: '#f59e0b', valve: '#f8fafc' },
  { body: '#f8fafc', finish: 'gloss', caliper: '#dc2626', valve: '#dc2626' },
];

function inferEngineConfig(v: VehicleSpec): EngineConfig {
  const sum = (v.engineSummary ?? '').toLowerCase();
  let cyl = 4;
  if (sum.includes('12-cyl') || sum.includes('v12')) cyl = 12;
  else if (sum.includes('10-cyl') || sum.includes('v10')) cyl = 10;
  else if (sum.includes('8-cyl') || sum.includes('v8')) cyl = 8;
  else if (sum.includes('6-cyl') || sum.includes('v6') || sum.includes('i6') || sum.includes('flat-6')) cyl = 6;
  else if (sum.includes('5-cyl') || sum.includes('i5')) cyl = 5;
  else if (sum.includes('3-cyl') || sum.includes('i3')) cyl = 3;
  else if (sum.includes('2-cyl') || sum.includes('twin')) cyl = 2;
  else if (v.archetype === 'hypercar' || v.archetype === 'supercar' || v.archetype === 'muscle_1960s') cyl = 8;
  else if (v.archetype === 'open_wheel' || v.archetype === 'lmp_prototype' || v.archetype === 'gt_car') cyl = 6;

  const layout: EngineLayout = cyl >= 8 ? 'v8' : cyl >= 5 ? 'v6' : 'inline4';

  const displMatch = sum.match(/(\d+(?:\.\d+)?)\s*l/);
  const displL = displMatch ? Number(displMatch[1]) : layout === 'v8' ? 4.4 : layout === 'v6' ? 3.0 : 2.0;
  const effCyl = layout === 'v8' ? 8 : layout === 'v6' ? 6 : 4;
  const volPerCylCc = Math.max(280, Math.min(820, (displL * 1000) / effCyl));
  const boreMm = Math.round(Math.max(74, Math.min(104, Math.cbrt((volPerCylCc * 4000) / Math.PI) * 1.02)));
  const strokeMm = Math.round(Math.max(64, Math.min(100, (volPerCylCc * 4000) / (Math.PI * boreMm * boreMm))));

  const aspiration: AspirationType = sum.includes('twin')
    ? 'twin_turbo'
    : sum.includes('turbo') || sum.includes('supercharg')
      ? 'turbo'
      : v.archetype === 'hypercar' || v.archetype === 'lmp_prototype'
        ? 'twin_turbo'
        : 'na';

  const redlineRpm =
    v.archetype === 'open_wheel' || v.archetype === 'hypercar' || v.archetype === 'supercar'
      ? 8800
      : v.archetype === 'jdm_sports_1990s' || v.archetype === 'gt_car'
        ? 8200
        : v.fuelType === 'diesel'
          ? 6500
          : 7200;

  return {
    layout,
    boreMm,
    strokeMm,
    vAngleDeg: layout === 'inline4' ? 60 : layout === 'v6' ? 60 : 90,
    compressionRatio: aspiration === 'na' ? 11.4 : 10.2,
    aspiration,
    boostPsi: aspiration === 'twin_turbo' ? 16 : aspiration === 'turbo' ? 12 : 0,
    redlineRpm,
  };
}

function inferVehicleConfig(v: VehicleSpec, dims: TopDesignPreset['dims']): VehicleConfig {
  const arch = v.archetype;
  const base = ARCHETYPE_BASELINES[arch];
  const noseHeight =
    arch === 'hypercar' || arch === 'supercar' || arch === 'open_wheel' || arch === 'wedge_1970s' || arch === 'lsr_streamliner'
      ? 0.27
      : arch === 'suv' || arch === 'pickup' || arch === 'van' || arch === 'box_truck' || arch === 'semi_tractor' || arch === 'edwardian_tourer'
        ? 0.62
        : 0.42;

  const cabinRake =
    arch === 'hypercar' || arch === 'supercar' || arch === 'lmp_prototype' || arch === 'lsr_streamliner'
      ? 0.30
      : arch === 'coupe' || arch === 'jdm_sports_1990s' || arch === 'muscle_1960s' || arch === 'gt_car'
        ? 0.40
        : arch === 'suv' || arch === 'pickup' || arch === 'van' || arch === 'hatchback' || arch === 'kei_car'
          ? 0.70
          : 0.52;

  const tailTaper =
    arch === 'hypercar' || arch === 'streamliner_1930s' || arch === 'lsr_streamliner' || arch === 'solar_challenge'
      ? 0.78
      : arch === 'hatchback' || arch === 'suv' || arch === 'wagon' || arch === 'pickup' || arch === 'van'
        ? 0.28
        : 0.52;

  const rideHeightMm =
    arch === 'open_wheel' || arch === 'lmp_prototype' || arch === 'lsr_streamliner'
      ? 62
      : arch === 'hypercar' || arch === 'supercar' || arch === 'gt_car'
        ? 84
        : arch === 'suv' || arch === 'pickup' || arch === 'rally_car' || arch === 'group_b_rally'
          ? 156
          : 120;

  const rearWingAngleDeg =
    arch === 'open_wheel' || arch === 'lmp_prototype'
      ? 20
      : arch === 'hypercar' || arch === 'gt_car' || arch === 'supercar' || arch === 'group_b_rally' || arch === 'rally_car'
        ? 10
        : arch === 'jdm_sports_1990s' || arch === 'wedge_1970s'
          ? 6
          : 1;

  const gearProfile: GearProfile =
    arch === 'hypercar' || arch === 'supercar' || arch === 'lsr_streamliner' || arch === 'gt_car'
      ? 'top_speed_300'
      : arch === 'rally_car' || arch === 'group_b_rally' || arch === 'dragster' || arch === 'hot_hatch_1980s'
        ? 'acceleration'
        : 'balanced';

  const massKg = Math.round(Math.max(850, Math.min(1800, v.curbMassKg.value ?? base.curbMassKg)));

  return {
    noseHeight,
    cabinRake,
    tailTaper,
    rideHeightMm,
    rearWingAngleDeg,
    chassisMassKg: massKg,
    gearProfile,
    targetSpeedKmh: arch === 'hypercar' || arch === 'supercar' || arch === 'lsr_streamliner' ? 300 : 240,
    archetype: arch,
    wheelbaseM: dims.wheelbaseM,
    lengthM: dims.lengthM,
    widthM: dims.widthM,
    heightM: dims.heightM,
    drivetrain: v.drivetrain,
    sourceLabel: v.primarySource.source,
    hasOfficialDims:
      v.curbMassKg.meta.confidence === 'official' ||
      v.wheelbaseM.meta.confidence === 'official' ||
      v.lengthM.meta.confidence === 'official',
  };
}

function main() {
  const manifestPath = path.join(CATALOG_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as CatalogManifest;

  const allVehicles: VehicleSpec[] = [];
  for (const shard of manifest.shards) {
    const shardPath = path.join(ROOT, 'public', shard.path);
    const arr = JSON.parse(fs.readFileSync(shardPath, 'utf8')) as VehicleSpec[];
    allVehicles.push(...arr);
  }

  console.log(`Loaded ${allVehicles.length.toLocaleString()} full vehicles across ${manifest.shards.length} shards.`);

  // Score vehicles so iconic, well-populated (mass + wheelbase + L/W/H), and diverse models rank first
  const ICONIC_KEYWORDS = [
    '911', 'supra', 'skyline', 'gt-r', 'gtr', 'nsx', 'miata', 'mx-5', 'rx-7', 'mustang', 'camaro', 'corvette',
    'charger', 'challenger', 'viper', 'ford gt', 'gt40', 'ferrari', 'f40', 'f50', 'enzo', 'laferrari', 'countach',
    'diablo', 'aventador', 'huracan', 'murcielago', 'mclaren', 'p1', '720s', 'senna', 'veyron', 'chiron', 'agera',
    'jesko', 'zonda', 'huayra', 'm3', 'm5', 'e30', 'e46', 'golf gti', 'civic', 'type r', 'impreza', 'wrx',
    'lancer', 'evo', 'quattro', 'delta', 'stratos', 'land cruiser', 'wrangler', 'bronco', 'f-150', 'silverado',
    'model s', 'model 3', 'taycan', 'ioniq', 'rivian', 'lucid', 'prius', 'model t', 'beetle', 'mini', '2cv',
    'ds', 'e-type', 'db5', 'vantage', 'valkyrie', 'benz', 'patent', 'testarossa', '288 gto', '959', 'carrera gt',
    '918', 's2000', '350z', '370z', 'silvia', '180sx', 'rs6', 'r8', 'amg gt', 'c63', 'sls', 'slr', '300sl',
    'lfa', '86', 'brz', 'focus rs', 'fiesta', 'clio', 'megane', '205', 'alpine', 'a110', 'elise', 'exige',
    'esprit', 'veneno', 'sesto', 'huayra', 'valour', 'regera', 'gemera', 'nevera', 'evija', 'battista', 'f1',
    'indy', 'le mans', '919', '962', '787b', 'c9', 'r8c', 'delta wing', 'alto', 'cappuccino', 'beat', 's660',
    'defender', 'g-class', 'cayenne', 'urus', 'ram', 'tacoma', 'tundra', 'transit', 'sprinter', 'ducati', 'ninja'
  ];

  const scored = allVehicles.map((v) => {
    let score = 0;
    const isWdMass = v.curbMassKg.meta.confidence === 'official';
    const isWdWb = v.wheelbaseM.meta.confidence === 'official';
    const isWdLen = v.lengthM.meta.confidence === 'official';
    const isWdSpeed = v.topSpeedMs.meta.confidence === 'official';
    if (isWdMass) score += 25;
    if (isWdWb) score += 22;
    if (isWdLen) score += 16;
    if (isWdSpeed) score += 15;
    if (v.engineSummary) score += 10;
    if (v.drivetrain !== 'unknown') score += 6;

    const full = `${v.make} ${v.model}`.toLowerCase();
    for (const kw of ICONIC_KEYWORDS) {
      if (full.includes(kw)) {
        score += 35;
        break;
      }
    }
    if (
      v.archetype === 'hypercar' ||
      v.archetype === 'supercar' ||
      v.archetype === 'open_wheel' ||
      v.archetype === 'lmp_prototype' ||
      v.archetype === 'jdm_sports_1990s' ||
      v.archetype === 'muscle_1960s' ||
      v.archetype === 'group_b_rally'
    ) {
      score += 12;
    }
    return { v, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Deduplicate by make + normalized base model so we get 320+ distinct cars across all archetypes
  const selected: VehicleSpec[] = [];
  const seenModelKeys = new Set<string>();
  const archetypeCounts = new Map<VehicleArchetypeId, number>();

  // Pass 1: Ensure every archetype gets up to 6 top representatives
  for (const { v } of scored) {
    const key = `${v.make.toLowerCase()}::${v.model.toLowerCase().replace(/\s+(awd|fwd|rwd|4wd|2wd|auto|manual).*/i, '').trim()}`;
    if (seenModelKeys.has(key)) continue;
    const cnt = archetypeCounts.get(v.archetype) ?? 0;
    if (cnt < 6) {
      seenModelKeys.add(key);
      archetypeCounts.set(v.archetype, cnt + 1);
      selected.push(v);
    }
    if (selected.length >= 240) break;
  }

  // Pass 2: Fill up to 340 distinct Top Car Designs sorted by highest iconic + official score
  for (const { v } of scored) {
    if (selected.length >= 340) break;
    const key = `${v.make.toLowerCase()}::${v.model.toLowerCase().replace(/\s+(awd|fwd|rwd|4wd|2wd|auto|manual).*/i, '').trim()}`;
    if (seenModelKeys.has(key)) continue;
    seenModelKeys.add(key);
    selected.push(v);
  }

  // Also ensure every missing archetype (e.g. two-wheelers / open_wheel / lsr_streamliner if scarce in Q3231690)
  // has at least 1 canonical MechForge engineering reference build so all 41 archetypes are testable!
  const coveredArchs = new Set(selected.map((s) => s.archetype));
  const presets: TopDesignPreset[] = selected.map((v, idx) => {
    const base = ARCHETYPE_BASELINES[v.archetype];
    const dims = {
      wheelbaseM: Number((v.wheelbaseM.value ?? base.wheelbaseM).toFixed(2)),
      lengthM: Number((v.lengthM.value ?? base.lengthM).toFixed(2)),
      widthM: Number((v.widthM.value ?? base.widthM).toFixed(2)),
      heightM: Number((v.heightM.value ?? base.heightM).toFixed(2)),
      trackM: Number((v.trackFrontM.value ?? base.trackM).toFixed(2)),
      cd: Number((v.cd.value ?? base.cd).toFixed(3)),
    };
    const pal = SIGNATURE_PALETTES[idx % SIGNATURE_PALETTES.length];
    const yearTag = v.yearStart ? `${v.yearStart} ` : '';
    const eng = inferEngineConfig(v);
    const veh = inferVehicleConfig(v, dims);
    const hasOfficial = Boolean(
      v.curbMassKg.meta.confidence === 'official' ||
        v.wheelbaseM.meta.confidence === 'official' ||
        v.lengthM.meta.confidence === 'official'
    );

    return {
      id: `top-${idx + 1}-${v.id.slice(0, 24)}`,
      vehicleId: v.id,
      name: `${yearTag}${v.make} ${v.model}`.trim(),
      make: v.make,
      model: v.model,
      yearStart: v.yearStart,
      yearEnd: v.yearEnd,
      era: v.era,
      country: v.country,
      bodyClass: v.bodyClass,
      category: categorizeArchetype(v.archetype, v.fuelType),
      archetype: v.archetype,
      drivetrain: v.drivetrain,
      fuelType: v.fuelType,
      engineSummary: v.engineSummary ?? `${(eng.layout === 'inline4' ? 'Inline-4' : eng.layout.toUpperCase())}`,
      engineRef: v.engineRef,
      suspensionType: v.suspensionType ?? base.suspensionType,
      tyreSize: v.tyreSize.value ?? base.tyreSize,
      sourceLabel: v.primarySource.source,
      sourceUrl: v.primarySource.sourceUrl,
      hasOfficialDims: hasOfficial,
      dims,
      engine: eng,
      vehicle: veh,
      paint: {
        body: { color: pal.body, finish: pal.finish },
        engineBlock: { color: '#94a3b8', finish: 'brushed' },
        valveCover: { color: pal.valve, finish: 'gloss' },
        aeroWing: { color: '#1e293b', finish: v.archetype === 'hypercar' || v.archetype === 'open_wheel' ? 'carbon' : 'matte' },
        wheels: { color: '#334155', finish: 'metallic' },
        calipers: { color: pal.caliper, finish: 'gloss' },
      },
    };
  });

  // Add canonical engineering archetype examples for any remaining uncovered archetypes
  for (const [archId, base] of Object.entries(ARCHETYPE_BASELINES)) {
    const aid = archId as VehicleArchetypeId;
    if (coveredArchs.has(aid)) continue;
    const pal = SIGNATURE_PALETTES[presets.length % SIGNATURE_PALETTES.length];
    const isEv = aid === 'ev_skateboard' || aid === 'solar_challenge';
    const eng: EngineConfig = {
      layout: aid === 'open_wheel' || aid === 'lmp_prototype' ? 'v6' : aid === 'dragster' ? 'v8' : 'inline4',
      boreMm: 86,
      strokeMm: 80,
      vAngleDeg: 90,
      compressionRatio: 11.2,
      aspiration: aid === 'open_wheel' || aid === 'lmp_prototype' ? 'turbo' : 'na',
      boostPsi: aid === 'open_wheel' ? 16 : 0,
      redlineRpm: aid === 'open_wheel' || aid === 'sport_bike' ? 9400 : 7500,
    };
    const dims = {
      wheelbaseM: base.wheelbaseM,
      lengthM: base.lengthM,
      widthM: base.widthM,
      heightM: base.heightM,
      trackM: base.trackM,
      cd: base.cd,
    };
    presets.push({
      id: `top-arch-${aid}`,
      vehicleId: `arch-${aid}`,
      name: `Reference ${base.label}`,
      make: 'Mechora Reference',
      model: base.label,
      yearStart: aid === 'motor_tricycle_1886' ? 1886 : 2024,
      yearEnd: null,
      era: aid === 'motor_tricycle_1886' ? 'pre_1920' : '2020s',
      country: 'Global Engineering',
      bodyClass: base.label,
      category: categorizeArchetype(aid, isEv ? 'ev' : 'petrol'),
      archetype: aid,
      drivetrain: aid === 'motorcycle' || aid === 'sport_bike' || aid === 'scooter' ? 'RWD' : 'AWD',
      fuelType: isEv ? 'ev' : 'petrol',
      engineSummary: isEv ? 'Electric Traction Unit' : `${eng.layout.toUpperCase()} Reference Powertrain`,
      engineRef: `tpl-${eng.layout}`,
      suspensionType: base.suspensionType,
      tyreSize: base.tyreSize,
      sourceLabel: 'Mechora Parametric Reference',
      sourceUrl: 'https://github.com/Jayaadeep/mechora',
      hasOfficialDims: false,
      dims,
      engine: eng,
      vehicle: {
        noseHeight: aid === 'open_wheel' || aid === 'lsr_streamliner' ? 0.25 : 0.42,
        cabinRake: aid === 'lsr_streamliner' || aid === 'lmp_prototype' ? 0.28 : 0.5,
        tailTaper: aid === 'lsr_streamliner' || aid === 'solar_challenge' ? 0.82 : 0.48,
        rideHeightMm: aid === 'open_wheel' ? 60 : 110,
        rearWingAngleDeg: aid === 'open_wheel' || aid === 'lmp_prototype' ? 18 : 4,
        chassisMassKg: Math.round(Math.max(850, Math.min(1800, base.curbMassKg))),
        gearProfile: aid === 'open_wheel' || aid === 'lsr_streamliner' ? 'top_speed_300' : 'balanced',
        targetSpeedKmh: aid === 'open_wheel' || aid === 'lsr_streamliner' ? 320 : 240,
        archetype: aid,
        wheelbaseM: dims.wheelbaseM,
        lengthM: dims.lengthM,
        widthM: dims.widthM,
        heightM: dims.heightM,
        drivetrain: 'RWD',
        sourceLabel: 'Mechora Reference Class Baseline',
        hasOfficialDims: false,
      },
      paint: {
        body: { color: pal.body, finish: pal.finish },
        engineBlock: { color: '#94a3b8', finish: 'brushed' },
        valveCover: { color: pal.valve, finish: 'gloss' },
        aeroWing: { color: '#1e293b', finish: 'carbon' },
        wheels: { color: '#334155', finish: 'metallic' },
        calipers: { color: pal.caliper, finish: 'gloss' },
      },
    });
  }

  const outPath = path.join(CATALOG_DIR, 'top_designs.json');
  fs.writeFileSync(outPath, JSON.stringify(presets));

  // Sync bundled CC0/MIT model count into manifest.json & ATTRIBUTIONS.md
  const cc0Path = path.join(ROOT, 'public', 'models', 'cc0', 'models.json');
  const cc0Models = fs.existsSync(cc0Path) ? JSON.parse(fs.readFileSync(cc0Path, 'utf8')) : [];
  manifest.counts.real3dModelsBundled = cc0Models.length;

  const existingCc0Attr = manifest.attributions.findIndex((a) => a.id === 'cc0-starter-3d');
  const cc0Entry = {
    id: 'cc0-starter-3d',
    name: 'Zuujis CC0 Cars & KenneyNL Racing Starter 3D Pack (Game-Style)',
    url: 'https://github.com/zuujis-cc0/free-game-assets-cars',
    license: 'CC0-1.0 / MIT',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    recordCount: cc0Models.length,
    coverageNotes: `${cc0Models.length} game-style .glb vehicle shells bundled under public/models/cc0/ with full credit.`,
    retrievedAt: new Date().toISOString().slice(0, 10),
  };
  if (existingCc0Attr >= 0) manifest.attributions[existingCc0Attr] = cc0Entry;
  else manifest.attributions.push(cc0Entry);

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  // Refresh ATTRIBUTIONS.md cleanly
  const attrLines = [
    '# Mechora — Data Sources & Attributions',
    '',
    `Auto-generated from \`public/catalog/manifest.json\` on ${manifest.generatedAt}.`,
    '',
    '## Live Catalog Totals',
    `- **Vehicles (Tier A)**: ${manifest.counts.vehiclesTotal.toLocaleString()} (${manifest.counts.vehiclesOfficialCount.toLocaleString()} with official physical mass/dimensions; remaining use clearly marked Archetype class estimates)`,
    `- **Preloaded Top Car Designs**: ${presets.length.toLocaleString()} default builds in \`public/catalog/top_designs.json\``,
    `- **Engines**: ${manifest.counts.enginesTotal.toLocaleString()} (${manifest.counts.engineTemplates} engineering kinematic templates + Wikidata engines)`,
    `- **Vehicle Archetypes (Tier B)**: ${manifest.counts.vehicleArchetypes}`,
    `- **Bundled Real 3D Models (CC0/MIT Game-Style)**: ${manifest.counts.real3dModelsBundled}`,
    `- **Shards**: ${manifest.counts.shardsCount} files under \`public/catalog/vehicles/\``,
    '',
    '## Upstream Public Sources & Bundled Assets',
    '',
    '| Source | License | Records | Coverage Notes | Retrieved |',
    '| --- | --- | ---: | --- | --- |',
    ...manifest.attributions.map(
      (a) => `| [${a.name}](${a.url}) | ${a.license} | ${a.recordCount.toLocaleString()} | ${a.coverageNotes} | ${a.retrievedAt} |`
    ),
    '',
    '## Bundled CC0 / MIT 3D Vehicle Models (Game-Style)',
    ...cc0Models.map((m: any) => `- **${m.name}** — Author: [${m.author}](${m.authorUrl}) · License: [${m.license}](${m.licenseUrl}) (\`${m.modelUrl}\`)`),
    '',
    '## Legal & Accuracy Commitments',
    '- No trademarked manufacturer badges or logos are painted on generic parametric bodies.',
    '- Unknown specs remain `null` (`unknown` in UI) or carry `confidence: "estimated"` badges derived transparently from vehicle body class.',
    '- GrabCAD assets are never bundled or re-hosted; only CC0/MIT game-style packs, local user-owned CAD imports, and authenticated Sketchfab API downloads are supported.',
    '',
  ];
  fs.writeFileSync(path.join(ROOT, 'ATTRIBUTIONS.md'), attrLines.join('\n'));

  console.log(`Generated ${presets.length} preloaded Top Car Designs -> public/catalog/top_designs.json (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
  console.log(`Bundled CC0/MIT 3D models synced: ${cc0Models.length}`);
}

main();
