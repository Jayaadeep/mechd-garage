import { z } from 'zod';

export const ConfidenceSchema = z.enum(['official', 'derived', 'estimated', 'user']);
export type SpecConfidence = z.infer<typeof ConfidenceSchema>;

export const SourceMetaSchema = z.object({
  source: z.string().min(1),
  sourceUrl: z.string().url(),
  retrievedAt: z.string().min(1),
  confidence: ConfidenceSchema,
  note: z.string().optional(),
});
export type SourceMeta = z.infer<typeof SourceMetaSchema>;

export function createSpecValueSchema<T extends z.ZodTypeAny>(valueSchema: T) {
  return z.object({
    value: valueSchema.nullable(),
    unit: z.string().optional(),
    meta: SourceMetaSchema,
  });
}

export const NumericSpecSchema = createSpecValueSchema(z.number().finite());
export const StringSpecSchema = createSpecValueSchema(z.string());
export type NumericSpec = z.infer<typeof NumericSpecSchema>;
export type StringSpec = z.infer<typeof StringSpecSchema>;

export const DrivetrainSchema = z.enum(['FWD', 'RWD', 'AWD', '4WD', 'unknown']);
export type Drivetrain = z.infer<typeof DrivetrainSchema>;

export const EnginePositionSchema = z.enum([
  'front',
  'mid',
  'rear',
  'underfloor',
  'rear-mid',
  'front-mid',
  'unknown',
]);

export const FuelTypeSchema = z.enum([
  'petrol',
  'diesel',
  'hybrid',
  'phev',
  'ev',
  'hydrogen',
  'cng_lpg',
  'flex_fuel',
  'other',
  'unknown',
]);

export const EraSchema = z.enum([
  'pre_1920',
  '1920s_1940s',
  '1950s',
  '1960s',
  '1970s',
  '1980s',
  '1990s',
  '2000s',
  '2010s',
  '2020s',
  'unknown',
]);

export const VehicleArchetypeIdSchema = z.enum([
  'motor_tricycle_1886',
  'edwardian_tourer',
  'streamliner_1930s',
  'tailfin_1950s',
  'muscle_1960s',
  'wedge_1970s',
  'hot_hatch_1980s',
  'group_b_rally',
  'jdm_sports_1990s',
  'kei_car',
  'city_car',
  'hatchback',
  'sedan',
  'wagon',
  'coupe',
  'convertible',
  'roadster',
  'suv',
  'crossover',
  'pickup',
  'minivan',
  'van',
  'bus',
  'box_truck',
  'semi_tractor',
  'three_wheeler',
  'quad_atv',
  'supercar',
  'hypercar',
  'gt_car',
  'open_wheel',
  'lmp_prototype',
  'rally_car',
  'dragster',
  'lsr_streamliner',
  'solar_challenge',
  'ev_skateboard',
  'motorcycle',
  'scooter',
  'sport_bike',
  'bicycle',
]);
export type VehicleArchetypeId = z.infer<typeof VehicleArchetypeIdSchema>;

export const VehicleSpecSchema = z.object({
  id: z.string().min(1),
  make: z.string().min(1),
  model: z.string().min(1),
  variant: z.string().optional(),
  yearStart: z.number().int().nullable(),
  yearEnd: z.number().int().nullable(),
  era: EraSchema,
  country: z.string().min(1),
  bodyClass: z.string().min(1),
  archetype: VehicleArchetypeIdSchema,
  drivetrain: DrivetrainSchema,
  enginePosition: EnginePositionSchema,
  engineRef: z.string().nullable(),
  engineSummary: z.string().nullable(),
  transmission: z.string().nullable(),
  fuelType: FuelTypeSchema,
  suspensionType: z.string().nullable(),
  tyreSize: StringSpecSchema,
  // All physical quantities strictly in SI units internally
  curbMassKg: NumericSpecSchema,
  wheelbaseM: NumericSpecSchema,
  lengthM: NumericSpecSchema,
  widthM: NumericSpecSchema,
  heightM: NumericSpecSchema,
  trackFrontM: NumericSpecSchema,
  trackRearM: NumericSpecSchema,
  powerKw: NumericSpecSchema,
  torqueNm: NumericSpecSchema,
  topSpeedMs: NumericSpecSchema,
  zeroTo100S: NumericSpecSchema,
  cd: NumericSpecSchema,
  frontalAreaM2: NumericSpecSchema,
  primarySource: SourceMetaSchema,
  mergedSources: z.array(SourceMetaSchema).default([]),
  shard: z.string().min(1),
  wikidataId: z.string().optional(),
  fueleconomyId: z.number().int().optional(),
});
export type VehicleSpec = z.infer<typeof VehicleSpecSchema>;

export const VehicleIndexItemSchema = z.object({
  id: z.string(),
  make: z.string(),
  model: z.string(),
  variant: z.string().optional(),
  yearStart: z.number().int().nullable(),
  yearEnd: z.number().int().nullable(),
  era: EraSchema,
  country: z.string(),
  bodyClass: z.string(),
  archetype: VehicleArchetypeIdSchema,
  drivetrain: DrivetrainSchema,
  fuelType: FuelTypeSchema,
  engineConfig: z.string().nullable(),
  engineRef: z.string().nullable(),
  powerKw: z.number().nullable(),
  powerConfidence: ConfidenceSchema,
  curbMassKg: z.number().nullable(),
  massConfidence: ConfidenceSchema,
  wheelbaseM: z.number().nullable(),
  cd: z.number().nullable(),
  cdConfidence: ConfidenceSchema,
  shard: z.string(),
});
export type VehicleIndexItem = z.infer<typeof VehicleIndexItemSchema>;

export const EngineLayoutSchema = z.enum([
  'single',
  'parallel_twin',
  'flat_twin',
  'inline3',
  'inline4',
  'inline5',
  'inline6',
  'inline8',
  'vr6',
  'v2',
  'v4',
  'v6',
  'v8_crossplane',
  'v8_flatplane',
  'v10',
  'v12',
  'v16',
  'flat4',
  'flat6',
  'flat8',
  'flat12',
  'flat16',
  'w8',
  'w12',
  'w16',
  'radial5',
  'radial7',
  'radial9',
  'radial_double',
  'rotary_cylinder',
  'opposed_piston',
  'h_type',
  'u_type',
  'x_type',
  'deltic',
  'wankel_1',
  'wankel_2',
  'wankel_3',
  'wankel_4',
  'gas_turbine',
  'stirling',
  'steam',
  'ev_bldc',
  'ev_pmsm',
  'ev_induction',
  'fuel_cell',
]);
export type EngineArchetypeId = z.infer<typeof EngineLayoutSchema>;

export const EngineCycleSchema = z.enum([
  '2_stroke',
  '4_stroke_otto',
  '4_stroke_diesel',
  'atkinson_miller',
  'six_stroke',
  'wankel',
  'brayton',
  'stirling',
  'rankine_steam',
  'electric',
  'fuel_cell',
]);

export const EngineSpecSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  manufacturer: z.string().min(1),
  era: EraSchema,
  templateId: EngineLayoutSchema,
  configurationLabel: z.string().min(1),
  cylinders: z.number().int().min(0),
  bankAngleDeg: z.number().finite(),
  crankThrowDeg: z.array(z.number().finite()),
  firingOrder: z.array(z.number().int()),
  displacementCc: NumericSpecSchema,
  boreMm: NumericSpecSchema,
  strokeMm: NumericSpecSchema,
  rodLengthMm: NumericSpecSchema,
  compressionRatio: NumericSpecSchema,
  cycle: EngineCycleSchema,
  aspiration: z.enum(['na', 'turbo', 'twin_turbo', 'supercharged', 'twincharged', 'electric']),
  valvetrain: z.string(),
  fuel: FuelTypeSchema,
  powerKw: NumericSpecSchema,
  powerRpm: z.number().nullable(),
  torqueNm: NumericSpecSchema,
  torqueRpm: z.number().nullable(),
  redlineRpm: z.number().int().positive(),
  primarySource: SourceMetaSchema,
  notes: z.string().optional(),
});
export type EngineSpec = z.infer<typeof EngineSpecSchema>;

export const ModelAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  origin: z.enum(['sketchfab', 'bundled_cc0', 'user_local']),
  category: z.enum(['real_3d', 'game_style_cc0', 'user_cad']),
  license: z.string().min(1),
  licenseUrl: z.string().url().optional(),
  author: z.string().min(1),
  authorUrl: z.string().url().optional(),
  modelUrl: z.string().min(1),
  thumbnailUrl: z.string().optional(),
  creditText: z.string().min(1),
  viewOnly: z.boolean().default(false),
  wheelbaseM: z.number().positive().nullable().default(null),
  detectedWheelNodes: z.array(z.string()).default([]),
  fileSizeBytes: z.number().int().nonnegative().optional(),
});
export type ModelAsset = z.infer<typeof ModelAssetSchema>;

export const ProblemDefSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().min(1),
  topic: z.string().min(1),
  title: z.string().min(1),
  difficulty: z.enum(['foundational', 'intermediate', 'exam']),
  promptTemplate: z.string().min(1),
  expectedUnit: z.string().min(1),
  tolerancePct: z.number().positive().default(2),
  hints: z.array(z.string()).min(2),
  commonMistakes: z.array(z.string()).min(1),
  linkedView: z.object({
    target: z.enum(['vehicle', 'engine']),
    archetypeOrTemplate: z.string(),
    highlightPart: z.string().optional(),
    presetParams: z.record(z.string(), z.union([z.number(), z.string()])).default({}),
  }),
});
export type ProblemDef = z.infer<typeof ProblemDefSchema>;

export const AttributionEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().url(),
  license: z.string(),
  licenseUrl: z.string().url().optional(),
  recordCount: z.number().int().nonnegative(),
  coverageNotes: z.string(),
  retrievedAt: z.string(),
});

export const CatalogManifestSchema = z.object({
  version: z.number().int().positive(),
  generatedAt: z.string().min(1),
  counts: z.object({
    vehiclesTotal: z.number().int().nonnegative(),
    vehiclesOfficialCount: z.number().int().nonnegative(),
    enginesTotal: z.number().int().nonnegative(),
    real3dModelsBundled: z.number().int().nonnegative(),
    vehicleArchetypes: z.number().int().nonnegative(),
    engineTemplates: z.number().int().nonnegative(),
    shardsCount: z.number().int().nonnegative(),
  }),
  shards: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      path: z.string(),
      count: z.number().int().nonnegative(),
      bytes: z.number().int().nonnegative(),
    })
  ),
  attributions: z.array(AttributionEntrySchema),
});
export type CatalogManifest = z.infer<typeof CatalogManifestSchema>;
