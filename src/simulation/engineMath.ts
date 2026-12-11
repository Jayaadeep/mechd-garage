import type { EngineConfig } from '../store/useStudioStore';

export interface DynoCurvePoint {
  rpm: number;
  torqueNm: number;
  powerKw: number;
  powerHp: number;
}

export interface EnginePerformanceSummary {
  cylinderCount: number;
  displacementCc: number;
  displacementL: number;
  peakTorqueNm: number;
  peakTorqueRpm: number;
  peakPowerHp: number;
  peakPowerKw: number;
  peakPowerRpm: number;
  curve: DynoCurvePoint[];
}

export function getCylinderCount(layout: EngineConfig['layout']): number {
  if (layout === 'inline4') return 4;
  if (layout === 'v6') return 6;
  return 8;
}

export function computeDisplacementCc(config: EngineConfig): number {
  const cylinders = getCylinderCount(config.layout);
  const boreCm = config.boreMm / 10;
  const strokeCm = config.strokeMm / 10;
  const singleCylinderCc = Math.PI * Math.pow(boreCm / 2, 2) * strokeCm;
  return singleCylinderCc * cylinders;
}

/**
 * Computes instantaneous torque & power from parametric engine dimensions,
 * compression ratio, forced induction boost, and volumetric efficiency curve.
 */
export function sampleEngineAtRpm(
  config: EngineConfig,
  rpm: number,
  throttle = 1.0
): { torqueNm: number; powerKw: number; powerHp: number } {
  const clampedRpm = Math.max(800, Math.min(config.redlineRpm + 150, rpm));
  const displacementL = computeDisplacementCc(config) / 1000;

  // Oversquare engines breathe better at high RPM; undersquare favors low-end torque
  const boreStrokeRatio = config.boreMm / config.strokeMm;
  const peakRpmRatio = Math.min(0.84, Math.max(0.60, 0.66 + (boreStrokeRatio - 1.0) * 0.22));
  const torquePeakRpm = config.redlineRpm * peakRpmRatio;

  // Normalized volumetric efficiency curve (bell-shaped around torquePeakRpm)
  const normRpm = clampedRpm / torquePeakRpm;
  const lowEndDrop = normRpm < 1 ? Math.pow(normRpm, 0.55) : 1;
  const highEndRollOff =
    normRpm > 1 ? Math.exp(-Math.pow((normRpm - 1) * 1.45, 2)) : 1;
  const ve = 0.72 + 0.30 * lowEndDrop * highEndRollOff;

  // Compression thermal efficiency factor (Otto cycle approximation)
  const compressionBonus = 0.88 + (config.compressionRatio - 8.5) * 0.032;

  // Forced induction multiplier with realistic turbo spool lag below 2400 RPM
  let boostMultiplier = 1.0;
  if (config.aspiration !== 'na' && config.boostPsi > 0) {
    const spoolFactor =
      config.aspiration === 'twin_turbo'
        ? Math.min(1, Math.max(0.15, (clampedRpm - 1500) / 1800))
        : Math.min(1, Math.max(0.1, (clampedRpm - 1900) / 2200));
    const effectivePsi = config.boostPsi * spoolFactor;
    boostMultiplier = 1 + (effectivePsi / 14.7) * 0.72;
  }

  // Specific torque ~ 98 Nm/L baseline for modern performance engines
  const baseTorqueNm = displacementL * 102 * ve * compressionBonus * boostMultiplier;

  // Soft rev-limiter cut near redline
  let limiterFactor = 1.0;
  if (clampedRpm > config.redlineRpm - 180) {
    limiterFactor = Math.max(
      0.15,
      1 - (clampedRpm - (config.redlineRpm - 180)) / 240
    );
  }

  const effectiveThrottle = Math.max(0.08, Math.min(1, throttle));
  const torqueNm = Math.max(0, baseTorqueNm * effectiveThrottle * limiterFactor);
  const powerKw = (torqueNm * clampedRpm) / 9549;
  const powerHp = powerKw * 1.34102;

  return { torqueNm, powerKw, powerHp };
}

export function computeEnginePerformance(
  config: EngineConfig
): EnginePerformanceSummary {
  const cylinderCount = getCylinderCount(config.layout);
  const displacementCc = computeDisplacementCc(config);
  const displacementL = displacementCc / 1000;

  const curve: DynoCurvePoint[] = [];
  let peakTorqueNm = 0;
  let peakTorqueRpm = 1000;
  let peakPowerHp = 0;
  let peakPowerKw = 0;
  let peakPowerRpm = 1000;

  const step = 250;
  for (let rpm = 1000; rpm <= config.redlineRpm; rpm += step) {
    const sample = sampleEngineAtRpm(config, rpm, 1.0);
    curve.push({ rpm, ...sample });
    if (sample.torqueNm > peakTorqueNm) {
      peakTorqueNm = sample.torqueNm;
      peakTorqueRpm = rpm;
    }
    if (sample.powerHp > peakPowerHp) {
      peakPowerHp = sample.powerHp;
      peakPowerKw = sample.powerKw;
      peakPowerRpm = rpm;
    }
  }

  return {
    cylinderCount,
    displacementCc,
    displacementL,
    peakTorqueNm,
    peakTorqueRpm,
    peakPowerHp,
    peakPowerKw,
    peakPowerRpm,
    curve,
  };
}

/**
 * Exact slider-crank kinematic solver for real piston displacement & rod tilt.
 */
export function solveSliderCrank(
  crankAngleRad: number,
  crankRadius: number,
  rodLength: number
): { pistonOffset: number; rodTiltRad: number } {
  const sinTheta = Math.sin(crankAngleRad);
  const cosTheta = Math.cos(crankAngleRad);
  const ratio = Math.max(-0.95, Math.min(0.95, (crankRadius * sinTheta) / rodLength));
  const rodTiltRad = Math.asin(ratio);
  const pistonOffset =
    crankRadius * cosTheta +
    Math.sqrt(Math.max(0.0001, rodLength * rodLength - Math.pow(crankRadius * sinTheta, 2)));

  return { pistonOffset, rodTiltRad };
}
