import * as THREE from 'three';
import type { VehicleArchetypeId } from '../../catalog/schemas';

export interface ArchetypeGeometryParams {
  archetype: VehicleArchetypeId;
  lengthM: number;
  widthM: number;
  heightM: number;
  wheelbaseM: number;
  noseHeight: number;
  cabinRake: number;
  tailTaper: number;
}

export interface ArchetypeSculptSpec {
  hoodY: number; // fraction of heightM at nose/hood
  beltY: number; // fraction of heightM at beltline
  roofY: number; // fraction of heightM at cabin peak
  trunkY: number; // fraction of heightM at rear deck
  windshieldZ: number; // -1 (rear) .. +1 (front) normalized
  roofStartZ: number;
  roofEndZ: number;
  cabinWidthRatio: number;
  wheelRadiusM: number;
  wheelWidthM: number;
  isOpenWheel?: boolean;
  isTwoWheeler?: boolean;
  isThreeWheeler?: boolean;
  isPickupBed?: boolean;
  hasTailfins?: boolean;
  hasWing?: boolean;
  superellipseExp: number;
}

export function getArchetypeSculptSpec(arch: VehicleArchetypeId): ArchetypeSculptSpec {
  switch (arch) {
    case 'open_wheel':
      return {
        hoodY: 0.38,
        beltY: 0.44,
        roofY: 0.88,
        trunkY: 0.48,
        windshieldZ: 0.15,
        roofStartZ: -0.05,
        roofEndZ: -0.55,
        cabinWidthRatio: 0.34,
        wheelRadiusM: 0.35,
        wheelWidthM: 0.34,
        isOpenWheel: true,
        hasWing: true,
        superellipseExp: 2.2,
      };
    case 'lmp_prototype':
    case 'lsr_streamliner':
    case 'solar_challenge':
      return {
        hoodY: 0.44,
        beltY: 0.52,
        roofY: 0.96,
        trunkY: 0.46,
        windshieldZ: 0.36,
        roofStartZ: 0.08,
        roofEndZ: -0.45,
        cabinWidthRatio: 0.56,
        wheelRadiusM: 0.34,
        wheelWidthM: 0.31,
        hasWing: arch === 'lmp_prototype',
        superellipseExp: 2.3,
      };
    case 'supercar':
    case 'wedge_1970s':
    case 'gt_car':
      return {
        hoodY: 0.48,
        beltY: 0.60,
        roofY: 0.98,
        trunkY: 0.62,
        windshieldZ: 0.40,
        roofStartZ: 0.10,
        roofEndZ: -0.42,
        cabinWidthRatio: 0.72,
        wheelRadiusM: 0.34,
        wheelWidthM: 0.29,
        hasWing: arch === 'gt_car' || arch === 'supercar',
        superellipseExp: arch === 'wedge_1970s' ? 4.2 : 2.6,
      };
    case 'muscle_1960s':
    case 'jdm_sports_1990s':
    case 'coupe':
    case 'roadster':
    case 'convertible':
      return {
        hoodY: 0.56,
        beltY: 0.64,
        roofY: arch === 'roadster' || arch === 'convertible' ? 0.88 : 0.98,
        trunkY: 0.63,
        windshieldZ: 0.24,
        roofStartZ: 0.02,
        roofEndZ: -0.52,
        cabinWidthRatio: 0.76,
        wheelRadiusM: 0.33,
        wheelWidthM: 0.25,
        hasWing: arch === 'jdm_sports_1990s',
        superellipseExp: 3.1,
      };
    case 'tailfin_1950s':
      return {
        hoodY: 0.58,
        beltY: 0.66,
        roofY: 0.98,
        trunkY: 0.72,
        windshieldZ: 0.26,
        roofStartZ: 0.06,
        roofEndZ: -0.40,
        cabinWidthRatio: 0.76,
        wheelRadiusM: 0.34,
        wheelWidthM: 0.21,
        hasTailfins: true,
        superellipseExp: 3.0,
      };
    case 'sedan':
    case 'ev_skateboard':
      return {
        hoodY: 0.54,
        beltY: 0.65,
        roofY: 0.99,
        trunkY: 0.65,
        windshieldZ: 0.34,
        roofStartZ: 0.12,
        roofEndZ: -0.48,
        cabinWidthRatio: 0.80,
        wheelRadiusM: 0.33,
        wheelWidthM: 0.23,
        superellipseExp: 3.0,
      };
    case 'hatchback':
    case 'hot_hatch_1980s':
    case 'group_b_rally':
    case 'rally_car':
    case 'city_car':
    case 'kei_car':
      return {
        hoodY: 0.52,
        beltY: 0.64,
        roofY: 0.99,
        trunkY: 0.80,
        windshieldZ: 0.42,
        roofStartZ: 0.16,
        roofEndZ: -0.78,
        cabinWidthRatio: 0.82,
        wheelRadiusM: arch === 'kei_car' ? 0.27 : 0.31,
        wheelWidthM: arch === 'kei_car' ? 0.17 : 0.22,
        hasWing: arch === 'group_b_rally' || arch === 'rally_car',
        superellipseExp: arch === 'hot_hatch_1980s' ? 4.4 : 3.2,
      };
    case 'wagon':
    case 'suv':
    case 'crossover':
    case 'minivan':
    case 'van':
      return {
        hoodY: arch === 'van' || arch === 'minivan' ? 0.52 : 0.56,
        beltY: 0.66,
        roofY: 0.99,
        trunkY: 0.84,
        windshieldZ: arch === 'van' ? 0.56 : 0.36,
        roofStartZ: arch === 'van' ? 0.32 : 0.14,
        roofEndZ: -0.84,
        cabinWidthRatio: 0.86,
        wheelRadiusM: arch === 'suv' ? 0.39 : 0.34,
        wheelWidthM: 0.26,
        superellipseExp: 3.8,
      };
    case 'pickup':
    case 'box_truck':
    case 'semi_tractor':
      return {
        hoodY: 0.58,
        beltY: 0.62,
        roofY: 0.99,
        trunkY: 0.58,
        windshieldZ: arch === 'box_truck' ? 0.54 : 0.32,
        roofStartZ: arch === 'box_truck' ? 0.34 : 0.14,
        roofEndZ: -0.15,
        cabinWidthRatio: 0.84,
        wheelRadiusM: arch === 'pickup' ? 0.40 : 0.48,
        wheelWidthM: 0.28,
        isPickupBed: true,
        superellipseExp: 4.5,
      };
    case 'bus':
      return {
        hoodY: 0.82,
        beltY: 0.85,
        roofY: 0.99,
        trunkY: 0.88,
        windshieldZ: 0.90,
        roofStartZ: 0.78,
        roofEndZ: -0.92,
        cabinWidthRatio: 0.94,
        wheelRadiusM: 0.48,
        wheelWidthM: 0.29,
        superellipseExp: 5.0,
      };
    case 'streamliner_1930s':
    case 'edwardian_tourer':
      return {
        hoodY: 0.54,
        beltY: 0.60,
        roofY: 0.96,
        trunkY: 0.58,
        windshieldZ: 0.18,
        roofStartZ: 0.02,
        roofEndZ: -0.62,
        cabinWidthRatio: 0.70,
        wheelRadiusM: 0.36,
        wheelWidthM: 0.16,
        superellipseExp: arch === 'streamliner_1930s' ? 2.1 : 3.6,
      };
    case 'motor_tricycle_1886':
    case 'three_wheeler':
      return {
        hoodY: 0.35,
        beltY: 0.48,
        roofY: arch === 'three_wheeler' ? 0.96 : 0.68,
        trunkY: 0.54,
        windshieldZ: 0.45,
        roofStartZ: 0.18,
        roofEndZ: -0.78,
        cabinWidthRatio: 0.78,
        wheelRadiusM: arch === 'motor_tricycle_1886' ? 0.42 : 0.24,
        wheelWidthM: 0.11,
        isThreeWheeler: true,
        superellipseExp: 2.8,
      };
    case 'motorcycle':
    case 'sport_bike':
    case 'scooter':
    case 'bicycle':
      return {
        hoodY: 0.58,
        beltY: 0.66,
        roofY: 0.92,
        trunkY: 0.62,
        windshieldZ: 0.35,
        roofStartZ: 0.10,
        roofEndZ: -0.30,
        cabinWidthRatio: 0.55,
        wheelRadiusM: arch === 'scooter' ? 0.22 : 0.31,
        wheelWidthM: arch === 'bicycle' ? 0.04 : 0.16,
        isTwoWheeler: true,
        superellipseExp: 2.1,
      };
    case 'dragster':
      return {
        hoodY: 0.24,
        beltY: 0.30,
        roofY: 0.76,
        trunkY: 0.40,
        windshieldZ: -0.15,
        roofStartZ: -0.30,
        roofEndZ: -0.68,
        cabinWidthRatio: 0.42,
        wheelRadiusM: 0.38,
        wheelWidthM: 0.36,
        hasWing: true,
        superellipseExp: 2.2,
      };
    case 'quad_atv':
      return {
        hoodY: 0.56,
        beltY: 0.64,
        roofY: 0.78,
        trunkY: 0.60,
        windshieldZ: 0.25,
        roofStartZ: 0.0,
        roofEndZ: -0.45,
        cabinWidthRatio: 0.58,
        wheelRadiusM: 0.31,
        wheelWidthM: 0.22,
        superellipseExp: 3.0,
      };
    default:
      return {
        hoodY: 0.54,
        beltY: 0.64,
        roofY: 0.98,
        trunkY: 0.64,
        windshieldZ: 0.32,
        roofStartZ: 0.10,
        roofEndZ: -0.48,
        cabinWidthRatio: 0.78,
        wheelRadiusM: 0.33,
        wheelWidthM: 0.24,
        superellipseExp: 3.0,
      };
  }
}

function smoothCenterlineNormals(geo: THREE.BufferGeometry) {
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getX(i)) < 1e-4) {
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      const len = Math.hypot(ny, nz) || 1;
      norm.setXYZ(i, 0, ny / len, nz / len);
    }
  }
  norm.needsUpdate = true;
}

/**
 * Generates a class-accurate parametric vehicle lower fuselage lofted across 36 stations,
 * scaled to the selected car's real length, width, height, and wheelbase,
 * with sculpted wheel arches and archetype-specific nose/deck/bed contours.
 */
export function buildArchetypeBodyGeometry(params: ArchetypeGeometryParams): THREE.BufferGeometry {
  const spec = getArchetypeSculptSpec(params.archetype);
  const halfL = params.lengthM * 0.5;
  const halfW = params.widthM * 0.5;
  const h = params.heightM;
  const halfWb = params.wheelbaseM * 0.5;

  const noseY = h * THREE.MathUtils.lerp(spec.hoodY * 0.72, spec.hoodY, params.noseHeight);
  const beltY = h * spec.beltY;
  const deckY = h * (spec.isPickupBed ? spec.beltY * 0.88 : spec.trunkY - (params.tailTaper - 0.5) * 0.08);
  const floorY = 0.04;

  const frontWheelZ = Math.min(halfL - spec.wheelRadiusM * 1.1, halfWb);
  const rearWheelZ = Math.max(-halfL + spec.wheelRadiusM * 1.1, -halfWb);

  const widthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(halfW * (spec.isOpenWheel ? 0.14 : spec.isTwoWheeler ? 0.32 : 0.76), 0, halfL),
    new THREE.Vector3(halfW * (spec.isOpenWheel ? 0.22 : 0.94), 0, halfL * 0.76),
    new THREE.Vector3(halfW * (spec.isOpenWheel ? 0.88 : 0.98), 0, frontWheelZ * 0.45),
    new THREE.Vector3(halfW * (spec.isOpenWheel ? 0.78 : 0.96), 0, 0),
    new THREE.Vector3(halfW * (spec.isOpenWheel ? 0.42 : 0.98), 0, rearWheelZ * 0.62),
    new THREE.Vector3(halfW * (spec.isOpenWheel ? 0.30 : 1 - (params.tailTaper - 0.3) * 0.16), 0, -halfL * 0.85),
    new THREE.Vector3(halfW * (spec.isOpenWheel ? 0.18 : 0.82), 0, -halfL),
  ]);

  const topCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, noseY * 0.78, halfL),
    new THREE.Vector3(0, noseY, halfL * 0.72),
    new THREE.Vector3(0, beltY, halfL * spec.windshieldZ),
    new THREE.Vector3(0, beltY * 1.02, 0),
    new THREE.Vector3(0, deckY, -halfL * 0.65),
    new THREE.Vector3(0, deckY * (spec.hasTailfins ? 1.16 : 0.94), -halfL),
  ]);

  const stations = 36;
  const halfRing = 14;
  const fullRing = halfRing * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= stations; s++) {
    const t = s / stations;
    const wPt = widthCurve.getPointAt(t);
    const yPt = topCurve.getPointAt(t);
    const z = THREE.MathUtils.lerp(halfL, -halfL, t);
    const sectionW = Math.max(0.06, wPt.x);
    const topY = Math.max(floorY + 0.08, yPt.y);

    // Wheel arch cutouts so tires sit cleanly in wheel wells
    const archR = spec.wheelRadiusM * 1.18;
    const dFront = Math.abs(z - frontWheelZ);
    const dRear = Math.abs(z - rearWheelZ);
    let archCut = 0;
    if (!spec.isOpenWheel && !spec.isTwoWheeler) {
      if (dFront < archR) archCut = Math.max(archCut, Math.sqrt(Math.max(0, 1 - (dFront / archR) ** 2)) * 0.24);
      if (dRear < archR) archCut = Math.max(archCut, Math.sqrt(Math.max(0, 1 - (dRear / archR) ** 2)) * 0.24);
    }

    const rightPts: [number, number][] = [];
    for (let r = 0; r <= halfRing; r++) {
      const a = (r / halfRing) * Math.PI;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const exp = 2 / spec.superellipseExp;
      const sx = Math.pow(Math.max(0, sinA), exp);
      let x = r === 0 || r === halfRing ? 0 : sectionW * sx;
      let y: number;
      if (cosA >= 0) {
        y = THREE.MathUtils.lerp((topY + floorY) * 0.52, topY, Math.pow(cosA, exp));
        if (spec.hasTailfins && t > 0.78 && sinA > 0.7) {
          y += (t - 0.78) * 0.42;
        }
      } else {
        y = THREE.MathUtils.lerp((topY + floorY) * 0.52, floorY, Math.pow(-cosA, 0.42));
      }
      if (archCut > 0 && x > sectionW * 0.56 && y < floorY + archR * 1.02) {
        x = Math.max(sectionW * 0.52, x - archCut);
      }
      rightPts.push([x, y]);
    }

    for (let r = 0; r < fullRing; r++) {
      const [rx, ry] = r <= halfRing ? rightPts[r] : rightPts[fullRing - r];
      positions.push(r <= halfRing ? rx : -rx, ry, z);
      uvs.push(r / fullRing, t);
    }
  }

  for (let s = 0; s < stations; s++) {
    for (let r = 0; r < fullRing; r++) {
      const nr = (r + 1) % fullRing;
      const a = s * fullRing + r;
      const b = s * fullRing + nr;
      const c = (s + 1) * fullRing + nr;
      const d = (s + 1) * fullRing + r;
      indices.push(a, d, b, b, d, c);
    }
  }

  // Front and rear end caps
  const fCenterIdx = positions.length / 3;
  positions.push(0, (noseY + floorY) * 0.5, halfL);
  uvs.push(0.5, 0);
  for (let r = 0; r < fullRing; r++) {
    indices.push(fCenterIdx, r, (r + 1) % fullRing);
  }

  const bCenterIdx = positions.length / 3;
  positions.push(0, (deckY + floorY) * 0.5, -halfL);
  uvs.push(0.5, 1);
  const lastBase = stations * fullRing;
  for (let r = 0; r < fullRing; r++) {
    indices.push(bCenterIdx, lastBase + ((r + 1) % fullRing), lastBase + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  smoothCenterlineNormals(geo);
  return geo;
}

/**
 * Generates the upper greenhouse / glass cabin / cab geometry tailored to the archetype
 * (upright pickup cab, long wagon/SUV roof, coupe fastback, open-wheel cockpit cowl).
 */
export function buildArchetypeCanopyGeometry(params: ArchetypeGeometryParams): THREE.BufferGeometry {
  const spec = getArchetypeSculptSpec(params.archetype);
  const halfL = params.lengthM * 0.5;
  const halfW = params.widthM * 0.5 * spec.cabinWidthRatio;
  const h = params.heightM;
  const baseBeltY = h * (spec.beltY - 0.04);
  const roofPeakY = h * THREE.MathUtils.lerp(spec.roofY * 0.9, spec.roofY, params.cabinRake);

  const zStart = halfL * spec.windshieldZ;
  const zRoofFront = halfL * spec.roofStartZ;
  const zRoofBack = halfL * spec.roofEndZ;
  const zRearBase = Math.max(-halfL * 0.94, zRoofBack - params.lengthM * (spec.isPickupBed ? 0.04 : 0.14));

  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, baseBeltY, zStart),
    new THREE.Vector3(0, roofPeakY * 0.98, zRoofFront),
    new THREE.Vector3(0, roofPeakY, (zRoofFront + zRoofBack) * 0.5),
    new THREE.Vector3(0, roofPeakY * 0.97, zRoofBack),
    new THREE.Vector3(0, baseBeltY * 1.02, zRearBase),
  ]);

  const stations = 22;
  const halfRing = 10;
  const fullRing = halfRing * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= stations; s++) {
    const t = s / stations;
    const p = spine.getPointAt(t);
    const taper = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const w = Math.max(0.05, halfW * (0.35 + 0.65 * Math.pow(taper, 0.35)));
    const rightPts: [number, number][] = [];
    for (let r = 0; r <= halfRing; r++) {
      const a = (r / halfRing) * Math.PI;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const x = r === 0 || r === halfRing ? 0 : w * Math.pow(Math.max(0, sinA), 0.55);
      const y =
        cosA >= 0
          ? THREE.MathUtils.lerp(baseBeltY, p.y, Math.pow(cosA, 0.65))
          : THREE.MathUtils.lerp(baseBeltY, baseBeltY - 0.04, Math.pow(-cosA, 0.6));
      rightPts.push([x, y]);
    }
    for (let r = 0; r < fullRing; r++) {
      const [rx, ry] = r <= halfRing ? rightPts[r] : rightPts[fullRing - r];
      positions.push(r <= halfRing ? rx : -rx, ry, p.z);
      uvs.push(r / fullRing, t);
    }
  }

  for (let s = 0; s < stations; s++) {
    for (let r = 0; r < fullRing; r++) {
      const nr = (r + 1) % fullRing;
      const a = s * fullRing + r;
      const b = s * fullRing + nr;
      const c = (s + 1) * fullRing + nr;
      const d = (s + 1) * fullRing + r;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  smoothCenterlineNormals(geo);
  return geo;
}
