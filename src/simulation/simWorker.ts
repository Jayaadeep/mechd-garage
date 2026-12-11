import type {
  EngineConfig,
  LiveTelemetry,
  StudioMode,
  TelemetryPoint,
  VehicleConfig,
} from '../store/useStudioStore';
import { sampleEngineAtRpm } from './engineMath';
import {
  AIR_DENSITY_KG_M3,
  GRAVITY_MS2,
  WHEEL_RADIUS_M,
  computeAeroMetrics,
  getGearSetup,
} from './aeroSolver';

export interface WorkerInboundMessage {
  type: 'config' | 'reset';
  mode?: StudioMode;
  simRunning?: boolean;
  throttle?: number;
  manualRpm?: number;
  dynoAutoSweep?: boolean;
  engine?: EngineConfig;
  vehicle?: VehicleConfig;
}

let mode: StudioMode = 'sketch';
let simRunning = true;
let throttle = 1.0;
let manualRpm = 3500;
let dynoAutoSweep = true;

let engine: EngineConfig = {
  layout: 'v8',
  boreMm: 92,
  strokeMm: 82,
  vAngleDeg: 90,
  compressionRatio: 10.8,
  aspiration: 'twin_turbo',
  boostPsi: 14,
  redlineRpm: 8200,
};

let vehicle: VehicleConfig = {
  noseHeight: 0.30,
  cabinRake: 0.34,
  tailTaper: 0.72,
  rideHeightMm: 85,
  rearWingAngleDeg: 6,
  chassisMassKg: 1280,
  gearProfile: 'top_speed_300',
  targetSpeedKmh: 300,
};

// Dynamic state
let t = 0;
let rpm = 1200;
let sweepDir = 1;
let speedMs = 0;
let gearIdx = 0;
let shiftCooldown = 0;
let coolantTempC = 84;
let lastAccelMs2 = 0;
let peakSpeedKmh = 0;
let zeroTo100S: number | null = null;
let zeroTo200S: number | null = null;
let zeroToTargetS: number | null = null;
let history: TelemetryPoint[] = [];
let lastHistorySampleT = -1;

function resetSimState() {
  t = 0;
  rpm = 1200;
  sweepDir = 1;
  speedMs = 0;
  gearIdx = 0;
  shiftCooldown = 0;
  coolantTempC = 84;
  lastAccelMs2 = 0;
  peakSpeedKmh = 0;
  zeroTo100S = null;
  zeroTo200S = null;
  zeroToTargetS = null;
  history = [];
  lastHistorySampleT = -1;
}

function diagnoseBottleneck(
  currentPeakKmh: number,
  targetKmh: number,
  maxGearKmh: number,
  aeroReqHp: number,
  peakEngineHp: number
): string {
  if (currentPeakKmh >= targetKmh) {
    return `Target ${targetKmh} km/h achieved! Stable aerodynamic balance.`;
  }
  if (maxGearKmh < targetKmh + 5) {
    return `Gear-limited at ${Math.round(maxGearKmh)} km/h — switch to Top-Speed 300 gearing or raise redline.`;
  }
  if (aeroReqHp > peakEngineHp * 0.96) {
    return `Drag-limited: needs ~${Math.round(aeroReqHp)} HP at ${targetKmh} km/h. Lower nose/wing angle or add boost.`;
  }
  return `Accelerating toward ${targetKmh} km/h...`;
}

function stepPhysics(dt: number) {
  if (!simRunning) return;

  t += dt;
  const aero = computeAeroMetrics(vehicle, engine.redlineRpm);
  const gears = getGearSetup(vehicle.gearProfile);

  let torqueNm = 0;
  let powerHp = 0;
  let dragN = 0;
  let downforceN = 0;
  let wheelForceN = 0;
  let rollingN = 0;
  let accelMs2 = 0;

  if (mode === 'dyno' || mode === 'sketch' || mode === 'paint') {
    if (mode === 'dyno' && dynoAutoSweep) {
      rpm += sweepDir * 1650 * dt;
      if (rpm >= engine.redlineRpm - 50) {
        rpm = engine.redlineRpm - 50;
        sweepDir = -1;
      } else if (rpm <= 1200) {
        rpm = 1200;
        sweepDir = 1;
      }
    } else {
      const targetRpm = mode === 'dyno' ? manualRpm : 1800 + throttle * 1600;
      rpm += (targetRpm - rpm) * Math.min(1, dt * 6);
    }

    const out = sampleEngineAtRpm(engine, rpm, mode === 'dyno' ? throttle : 0.45);
    torqueNm = out.torqueNm;
    powerHp = out.powerHp;
    coolantTempC = Math.min(104, 84 + (powerHp / 600) * 14);
  } else {
    // Wind tunnel / 300 km/h track longitudinal solver
    if (shiftCooldown > 0) shiftCooldown -= dt;

    const currentRatio = gears.ratios[gearIdx] * gears.finalDrive;
    const wheelRpm = (speedMs / (2 * Math.PI * WHEEL_RADIUS_M)) * 60;
    const coupledRpm = Math.max(1250, wheelRpm * currentRatio);

    // Smooth flywheel/clutch slip at launch
    rpm = speedMs < 4 ? Math.max(2800 * throttle, coupledRpm) : coupledRpm;
    rpm = Math.min(engine.redlineRpm + 80, rpm);

    // Upshift / downshift logic
    if (shiftCooldown <= 0) {
      if (rpm >= engine.redlineRpm - 180 && gearIdx < gears.ratios.length - 1) {
        gearIdx += 1;
        shiftCooldown = 0.14;
      } else if (rpm < engine.redlineRpm * 0.48 && gearIdx > 0 && throttle > 0.6) {
        gearIdx -= 1;
        shiftCooldown = 0.18;
      }
    }

    const activeRatio = gears.ratios[gearIdx] * gears.finalDrive;
    const activeThrottle = shiftCooldown > 0 ? 0.1 : throttle;
    const out = sampleEngineAtRpm(engine, rpm, activeThrottle);
    torqueNm = out.torqueNm;
    powerHp = out.powerHp;

    const drivetrainEfficiency = 0.89;
    const rawWheelForce = (torqueNm * activeRatio * drivetrainEfficiency) / WHEEL_RADIUS_M;

    // Dynamic downforce increases tire grip at high speeds
    const q = 0.5 * AIR_DENSITY_KG_M3 * speedMs * speedMs;
    dragN = q * aero.cdA;
    downforceN = q * aero.frontalAreaM2 * Math.max(0, -aero.cl);

    const maxGripN = (vehicle.chassisMassKg * GRAVITY_MS2 + downforceN) * 1.18;
    wheelForceN = Math.min(rawWheelForce, maxGripN);
    rollingN = speedMs > 0.1 ? 0.013 * vehicle.chassisMassKg * GRAVITY_MS2 : 0;

    const netForce = wheelForceN - dragN - rollingN;
    accelMs2 = netForce / vehicle.chassisMassKg;
    lastAccelMs2 = accelMs2;
    speedMs = Math.max(0, speedMs + accelMs2 * dt);

    const speedKmh = speedMs * 3.6;
    if (speedKmh > peakSpeedKmh) peakSpeedKmh = speedKmh;
    if (zeroTo100S === null && speedKmh >= 100) zeroTo100S = t;
    if (zeroTo200S === null && speedKmh >= 200) zeroTo200S = t;
    if (zeroToTargetS === null && speedKmh >= vehicle.targetSpeedKmh) {
      zeroToTargetS = t;
    }

    coolantTempC = Math.min(108, 86 + (speedKmh / 300) * 16);
  }

  const speedKmh = speedMs * 3.6;
  if (t - lastHistorySampleT >= 0.12) {
    lastHistorySampleT = t;
    history.push({ t, speedKmh, rpm, powerHp, dragN });
    if (history.length > 120) history.shift();
  }
}

const FIXED_DT = 1 / 120;
let lastPostMs = 0;

setInterval(() => {
  for (let i = 0; i < 4; i++) {
    stepPhysics(FIXED_DT);
  }

  const now = performance.now();
  if (now - lastPostMs >= 33) {
    lastPostMs = now;
    const speedKmh = speedMs * 3.6;
    const aero = computeAeroMetrics(vehicle, engine.redlineRpm);
    const outPeak = sampleEngineAtRpm(engine, engine.redlineRpm * 0.85, 1.0);
    const outNow = sampleEngineAtRpm(engine, rpm, throttle);

    const payload: LiveTelemetry = {
      t,
      rpm,
      torqueNm: outNow.torqueNm,
      powerKw: outNow.powerKw,
      powerHp: outNow.powerHp,
      speedKmh,
      gear: gearIdx + 1,
      dragN: 0.5 * AIR_DENSITY_KG_M3 * speedMs * speedMs * aero.cdA,
      downforceN:
        0.5 * AIR_DENSITY_KG_M3 * speedMs * speedMs * aero.frontalAreaM2 * Math.max(0, -aero.cl),
      wheelForceN:
        mode === 'windtunnel'
          ? (outNow.torqueNm * getGearSetup(vehicle.gearProfile).ratios[gearIdx] *
              getGearSetup(vehicle.gearProfile).finalDrive *
              0.89) /
            WHEEL_RADIUS_M
          : 0,
      rollingN: speedMs > 0.1 ? 0.013 * vehicle.chassisMassKg * GRAVITY_MS2 : 0,
      accelMs2: mode === 'windtunnel' ? lastAccelMs2 : 0,
      coolantTempC,
      peakSpeedKmh,
      zeroTo100S,
      zeroTo200S,
      zeroToTargetS,
      reachedTarget: zeroToTargetS !== null,
      bottleneck: diagnoseBottleneck(
        peakSpeedKmh,
        vehicle.targetSpeedKmh,
        aero.maxGearSpeedKmh,
        aero.powerRequiredAtTargetHp,
        outPeak.powerHp
      ),
      history: [...history],
    };

    self.postMessage(payload);
  }
}, 33);

self.onmessage = (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;
  if (msg.type === 'reset') {
    resetSimState();
    return;
  }
  if (msg.type === 'config') {
    if (msg.mode !== undefined) mode = msg.mode;
    if (msg.simRunning !== undefined) simRunning = msg.simRunning;
    if (msg.throttle !== undefined) throttle = msg.throttle;
    if (msg.manualRpm !== undefined) manualRpm = msg.manualRpm;
    if (msg.dynoAutoSweep !== undefined) dynoAutoSweep = msg.dynoAutoSweep;
    if (msg.engine !== undefined) engine = msg.engine;
    if (msg.vehicle !== undefined) vehicle = msg.vehicle;
  }
};
