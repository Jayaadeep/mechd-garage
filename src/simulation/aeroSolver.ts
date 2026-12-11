import type { GearProfile, VehicleConfig } from '../store/useStudioStore';

export const AIR_DENSITY_KG_M3 = 1.225; // Sea level ISA
export const GRAVITY_MS2 = 9.80665;
export const WHEEL_RADIUS_M = 0.335; // 26.4" performance tire outer radius

export interface AeroMetrics {
  frontalAreaM2: number;
  cd: number;
  cl: number; // Negative = downforce
  cdA: number;
  ldRatio: number; // Aero efficiency |Cl| / Cd
  frontBalancePct: number; // % of downforce on front axle (CoP)
  dragForceAtTargetN: number;
  downforceAtTargetN: number;
  powerRequiredAtTargetKw: number;
  powerRequiredAtTargetHp: number;
  maxGearSpeedKmh: number;
}

export interface GearSetup {
  ratios: number[];
  finalDrive: number;
}

export function getGearSetup(profile: GearProfile): GearSetup {
  if (profile === 'acceleration') {
    return {
      ratios: [3.42, 2.28, 1.68, 1.32, 1.08, 0.90],
      finalDrive: 3.90,
    };
  }
  if (profile === 'balanced') {
    return {
      ratios: [3.20, 2.10, 1.52, 1.18, 0.96, 0.79],
      finalDrive: 3.55,
    };
  }
  // top_speed_300: Tall 5th/6th gears tuned to allow 315+ km/h before redline
  return {
    ratios: [3.05, 1.98, 1.42, 1.08, 0.85, 0.69],
    finalDrive: 3.25,
  };
}

/**
 * Computes aerodynamic coefficients, projected frontal area, and power demand
 * at the student's target velocity (e.g. 300 km/h).
 */
export function computeAeroMetrics(
  vehicle: VehicleConfig,
  redlineRpm: number
): AeroMetrics {
  // Frontal area scales with nose height, cabin uprightness, and ride height
  const baseWidthM = 1.92;
  const effectiveHeightM =
    0.86 +
    vehicle.noseHeight * 0.24 +
    vehicle.cabinRake * 0.22 +
    (vehicle.rideHeightMm - 80) * 0.0012;
  const shapeFillFactor = 0.79;
  const frontalAreaM2 = Number((baseWidthM * effectiveHeightM * shapeFillFactor).toFixed(3));

  // Form drag Cd from nose wedge, cabin rake, fastback tail taper, ground clearance, and rear wing
  const nosePenalty = (vehicle.noseHeight - 0.25) * 0.14;
  const cabinPenalty = (vehicle.cabinRake - 0.25) * 0.16;
  const tailRecovery = (vehicle.tailTaper - 0.25) * 0.12; // smoother taper reduces wake drag
  const rideHeightPenalty = Math.max(0, (vehicle.rideHeightMm - 65) * 0.00045);
  const wingInducedDrag = Math.pow(vehicle.rearWingAngleDeg / 22, 1.35) * 0.085;

  const cd = Number(
    Math.max(
      0.19,
      Math.min(
        0.52,
        0.225 + nosePenalty + cabinPenalty - tailRecovery + rideHeightPenalty + wingInducedDrag
      )
    ).toFixed(3)
  );

  // Downforce (negative lift Cl): lower ride height + steeper rear wing increase downforce
  const groundEffectCl = -0.14 * Math.max(0.2, 1 - (vehicle.rideHeightMm - 60) / 140);
  const wingCl = -(vehicle.rearWingAngleDeg / 22) * 0.58;
  const frontBodyLift = Math.max(0, (vehicle.noseHeight - 0.28) * 0.25);
  const cl = Number((groundEffectCl + wingCl + frontBodyLift).toFixed(3));

  const cdA = Number((cd * frontalAreaM2).toFixed(3));
  const ldRatio = Number((Math.max(0, -cl) / Math.max(0.05, cd)).toFixed(2));
  // Center of Pressure shifts rearward as rear wing angle increases, forward with lower nose
  const frontBalancePct = Number(
    Math.max(
      28,
      Math.min(
        58,
        46 - vehicle.rearWingAngleDeg * 0.72 + (0.45 - vehicle.noseHeight) * 18
      )
    ).toFixed(1)
  );

  const targetMs = vehicle.targetSpeedKmh / 3.6;
  const qTarget = 0.5 * AIR_DENSITY_KG_M3 * targetMs * targetMs;
  const dragForceAtTargetN = qTarget * cdA;
  const downforceAtTargetN = qTarget * frontalAreaM2 * Math.max(0, -cl);

  // Power required at wheels = F_drag * v + rolling resistance * v (with ~11% drivetrain loss estimate)
  const rollingResistanceN = 0.013 * vehicle.chassisMassKg * GRAVITY_MS2;
  const wheelPowerKw = ((dragForceAtTargetN + rollingResistanceN) * targetMs) / 1000;
  const drivetrainEfficiency = 0.89;
  const powerRequiredAtTargetKw = wheelPowerKw / drivetrainEfficiency;
  const powerRequiredAtTargetHp = powerRequiredAtTargetKw * 1.34102;

  // Max gear-limited velocity in 6th gear at redline
  const gears = getGearSetup(vehicle.gearProfile);
  const topGearRatio = gears.ratios[gears.ratios.length - 1] * gears.finalDrive;
  const wheelRpmAtRedline = redlineRpm / topGearRatio;
  const maxGearSpeedMs = (wheelRpmAtRedline / 60) * (2 * Math.PI * WHEEL_RADIUS_M);
  const maxGearSpeedKmh = maxGearSpeedMs * 3.6;

  return {
    frontalAreaM2,
    cd,
    cl,
    cdA,
    ldRatio,
    frontBalancePct,
    dragForceAtTargetN,
    downforceAtTargetN,
    powerRequiredAtTargetKw,
    powerRequiredAtTargetHp,
    maxGearSpeedKmh,
  };
}
