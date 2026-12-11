import * as THREE from 'three';

/**
 * Computes planar/cylindrical UVs for any BufferGeometry missing a UV attribute
 * so tangent-space normal maps and anisotropic PBR shaders never evaluate NaN.
 */
function ensureSafeUvs(geo: THREE.BufferGeometry) {
  if (geo.getAttribute('uv')) return;
  const pos = geo.getAttribute('position');
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uvs[i * 2] = x * 0.5 + z * 0.5;
    uvs[i * 2 + 1] = y * 0.5 + z * 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Forces symmetric mirror-plane vertices (|x| < 1e-4) to have normal.x = 0
 * so the left/right centerline seam is completely invisible.
 */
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
 * Generates a NACA 4-digit cambered aerofoil cross-section in XY.
 */
export function createNacaAirfoilShape(
  chord: number,
  maxCamber = 0.06,
  camberPos = 0.4,
  thickness = 0.12,
  inverted = true,
  samples = 28
): THREE.Vector2[] {
  const upper: THREE.Vector2[] = [];
  const lower: THREE.Vector2[] = [];

  for (let i = 0; i <= samples; i++) {
    const beta = (i / samples) * Math.PI;
    const xNorm = 0.5 * (1 - Math.cos(beta));

    const yt =
      5 *
      thickness *
      (0.2969 * Math.sqrt(xNorm) -
        0.126 * xNorm -
        0.3516 * xNorm * xNorm +
        0.2843 * Math.pow(xNorm, 3) -
        0.1015 * Math.pow(xNorm, 4));

    let yc = 0;
    let dyc = 0;
    if (xNorm < camberPos) {
      yc = (maxCamber / (camberPos * camberPos)) * (2 * camberPos * xNorm - xNorm * xNorm);
      dyc = ((2 * maxCamber) / (camberPos * camberPos)) * (camberPos - xNorm);
    } else {
      yc =
        (maxCamber / Math.pow(1 - camberPos, 2)) *
        (1 - 2 * camberPos + 2 * camberPos * xNorm - xNorm * xNorm);
      dyc = ((2 * maxCamber) / Math.pow(1 - camberPos, 2)) * (camberPos - xNorm);
    }

    const theta = Math.atan(dyc);
    const sign = inverted ? -1 : 1;

    const xCentered = (0.5 - xNorm) * chord;
    const xu = xCentered - yt * Math.sin(theta) * sign;
    const yu = (yc + yt * Math.cos(theta)) * chord * sign;
    const xl = xCentered + yt * Math.sin(theta) * sign;
    const yl = (yc - yt * Math.cos(theta)) * chord * sign;

    upper.push(new THREE.Vector2(xu, yu));
    lower.push(new THREE.Vector2(xl, yl));
  }

  const pts: THREE.Vector2[] = [...upper];
  for (let i = lower.length - 2; i >= 1; i--) {
    pts.push(lower[i]);
  }
  return pts;
}

export function buildNacaWingGeometry({
  span,
  chord,
  camber = 0.07,
  thickness = 0.13,
  twistDeg = 3,
  taperRatio = 0.84,
  tipCurlY = 0,
  inverted = true,
  spanSegments = 20,
}: {
  span: number;
  chord: number;
  camber?: number;
  thickness?: number;
  twistDeg?: number;
  taperRatio?: number;
  tipCurlY?: number;
  inverted?: boolean;
  spanSegments?: number;
}): THREE.BufferGeometry {
  const baseProfile = createNacaAirfoilShape(chord, camber, 0.4, thickness, inverted, 22);
  const ringLen = baseProfile.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= spanSegments; s++) {
    const t = s / spanSegments;
    const sym = Math.abs(t - 0.5) * 2;
    const x = (t - 0.5) * span;
    const scale = THREE.MathUtils.lerp(1, taperRatio, Math.pow(sym, 1.4));
    const twistRad = THREE.MathUtils.degToRad(twistDeg * Math.pow(sym, 1.2));
    const curlOffset = tipCurlY * Math.pow(sym, 3.2);
    const cosT = Math.cos(twistRad);
    const sinT = Math.sin(twistRad);

    for (let p = 0; p < ringLen; p++) {
      const pt = baseProfile[p];
      const pz = pt.x * scale;
      const py = pt.y * scale;
      const rotZ = pz * cosT - py * sinT;
      const rotY = pz * sinT + py * cosT + curlOffset;
      positions.push(x, rotY, rotZ);
      uvs.push(t * 4, p / ringLen);
    }
  }

  for (let s = 0; s < spanSegments; s++) {
    for (let p = 0; p < ringLen; p++) {
      const nextP = (p + 1) % ringLen;
      const a = s * ringLen + p;
      const b = (s + 1) * ringLen + p;
      const c = (s + 1) * ringLen + nextP;
      const d = s * ringLen + nextP;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const capTip = (ringIndex: number, reverse: boolean) => {
    const start = ringIndex * ringLen;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let p = 0; p < ringLen; p++) {
      cx += positions[(start + p) * 3];
      cy += positions[(start + p) * 3 + 1];
      cz += positions[(start + p) * 3 + 2];
    }
    const centerIdx = positions.length / 3;
    positions.push(cx / ringLen, cy / ringLen, cz / ringLen);
    uvs.push(reverse ? 0 : 1, 0.5);
    for (let p = 0; p < ringLen; p++) {
      const nextP = (p + 1) % ringLen;
      if (reverse) indices.push(centerIdx, start + nextP, start + p);
      else indices.push(centerIdx, start + p, start + nextP);
    }
  };
  capTip(0, true);
  capTip(spanSegments, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildCurvedEndplateGeometry(
  length = 0.56,
  height = 0.32,
  thickness = 0.018
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-length * 0.5, -height * 0.45);
  shape.quadraticCurveTo(0, -height * 0.52, length * 0.52, -height * 0.34);
  shape.quadraticCurveTo(length * 0.56, 0.02, length * 0.44, height * 0.46);
  shape.quadraticCurveTo(-length * 0.05, height * 0.52, -length * 0.48, height * 0.38);
  shape.quadraticCurveTo(-length * 0.55, 0, -length * 0.5, -height * 0.45);

  const hole = new THREE.Path();
  hole.moveTo(-length * 0.22, -height * 0.18);
  hole.lineTo(length * 0.16, -height * 0.06);
  hole.lineTo(length * 0.12, height * 0.14);
  hole.lineTo(-length * 0.26, height * 0.02);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildSwanNeckPylonGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.32, 0.0);
  shape.quadraticCurveTo(0.08, 0.22, -0.18, 0.46);
  shape.quadraticCurveTo(-0.34, 0.60, -0.50, 0.52);
  shape.lineTo(-0.50, 0.42);
  shape.quadraticCurveTo(-0.34, 0.47, -0.22, 0.34);
  shape.quadraticCurveTo(-0.02, 0.12, 0.12, 0.0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  geo.translate(0, 0, -0.014);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildDiffuserStrakeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.36, 0.0);
  shape.quadraticCurveTo(0.05, 0.02, -0.34, 0.18);
  shape.lineTo(-0.36, 0.08);
  shape.quadraticCurveTo(0.04, -0.03, 0.34, -0.05);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.003,
    bevelThickness: 0.003,
  });
  geo.translate(0, 0, -0.007);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildLatheTireGeometry(
  width: number,
  outerRadius = 0.34,
  rimRadius = 0.24
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const shoulder = outerRadius - 0.018;
  const bulgeX = hw * 1.06;
  const grooveDepth = 0.009;

  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius, -hw * 0.94),
    new THREE.Vector2(rimRadius + 0.028, -hw * 1.02),
    new THREE.Vector2((rimRadius + shoulder) * 0.52, -bulgeX),
    new THREE.Vector2((rimRadius + shoulder) * 0.58, -bulgeX * 1.015),
    new THREE.Vector2((rimRadius + shoulder) * 0.64, -bulgeX),
    new THREE.Vector2(shoulder, -hw * 0.97),
    new THREE.Vector2(outerRadius, -hw * 0.80),
  ];

  const grooveCenters = [-hw * 0.48, -hw * 0.16, hw * 0.16, hw * 0.48];
  const gw = hw * 0.055;
  grooveCenters.forEach((gc) => {
    pts.push(new THREE.Vector2(outerRadius, gc - gw));
    pts.push(new THREE.Vector2(outerRadius - grooveDepth, gc - gw * 0.6));
    pts.push(new THREE.Vector2(outerRadius - grooveDepth, gc + gw * 0.6));
    pts.push(new THREE.Vector2(outerRadius, gc + gw));
  });

  pts.push(new THREE.Vector2(outerRadius, hw * 0.80));
  pts.push(new THREE.Vector2(shoulder, hw * 0.97));
  pts.push(new THREE.Vector2((rimRadius + shoulder) * 0.64, bulgeX));
  pts.push(new THREE.Vector2((rimRadius + shoulder) * 0.58, bulgeX * 1.015));
  pts.push(new THREE.Vector2((rimRadius + shoulder) * 0.52, bulgeX));
  pts.push(new THREE.Vector2(rimRadius + 0.028, hw * 1.02));
  pts.push(new THREE.Vector2(rimRadius, hw * 0.94));
  pts.push(new THREE.Vector2(rimRadius, -hw * 0.94));

  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildRimBarrelGeometry(
  width: number,
  rimRadius = 0.242
): THREE.BufferGeometry {
  const hw = width * 0.48;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius - 0.024, -hw),
    new THREE.Vector2(rimRadius, -hw),
    new THREE.Vector2(rimRadius, -hw * 0.72),
    new THREE.Vector2(rimRadius - 0.028, -hw * 0.55),
    new THREE.Vector2(rimRadius - 0.028, hw * 0.55),
    new THREE.Vector2(rimRadius - 0.008, hw * 0.82),
    new THREE.Vector2(rimRadius, hw),
    new THREE.Vector2(rimRadius - 0.016, hw),
    new THREE.Vector2(rimRadius - 0.036, hw * 0.76),
    new THREE.Vector2(rimRadius - 0.036, -hw * 0.76),
    new THREE.Vector2(rimRadius - 0.024, -hw),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildForgedSpokeGeometry(rimRadius = 0.232): THREE.BufferGeometry {
  const segments = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const r = THREE.MathUtils.lerp(0.052, rimRadius - 0.012, t);
    const halfW = THREE.MathUtils.lerp(0.015, 0.007, t);
    const halfD = THREE.MathUtils.lerp(0.014, 0.008, t);
    const concaveX = -0.024 + t * 0.026;
    const twistAngle = t * 0.24;
    const cosA = Math.cos(twistAngle);
    const sinA = Math.sin(twistAngle);

    const corners: [number, number][] = [
      [-halfD, -halfW],
      [halfD, -halfW],
      [halfD, halfW],
      [-halfD, halfW],
    ];
    corners.forEach(([dx, dz], cIdx) => {
      const rx = dx * cosA - dz * sinA + concaveX;
      const rz = dx * sinA + dz * cosA;
      positions.push(rx, r, rz);
      uvs.push(cIdx / 4, t);
    });
  }

  for (let i = 0; i < segments; i++) {
    for (let c = 0; c < 4; c++) {
      const nc = (c + 1) % 4;
      const a = i * 4 + c;
      const b = (i + 1) * 4 + c;
      const d = i * 4 + nc;
      const e = (i + 1) * 4 + nc;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * FORGE ARC Main Lofted Body:
 * 48 stations driven by CatmullRomCurve3 splines, recessed front/rear wheel wells (no tire clipping!),
 * split-blade nose, sculpted sidepod intakes with coke-bottle taper, Venturi tunnels, and smooth centerline normals.
 */
export function buildForgeArcBodyGeometry(
  noseHeight: number,
  cabinRake: number,
  tailTaper: number
): THREE.BufferGeometry {
  const nosePeak = 0.19 + noseHeight * 0.24;
  const fenderPeak = 0.45 + noseHeight * 0.20;
  const shoulderMid = 0.46 + cabinRake * 0.06;
  const rearHaunchY = 0.62 - (tailTaper - 0.25) * 0.12;
  const tailEdgeY = 0.46 - (tailTaper - 0.25) * 0.14;
  const tailHalfW = 0.78 - (tailTaper - 0.25) * 0.24;

  const spineTopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, nosePeak * 0.80, 2.38),
    new THREE.Vector3(0, nosePeak + 0.06, 1.92),
    new THREE.Vector3(0, fenderPeak * 0.90, 1.42),
    new THREE.Vector3(0, 0.48 + cabinRake * 0.05, 0.78),
    new THREE.Vector3(0, 0.58 + cabinRake * 0.12, 0.05),
    new THREE.Vector3(0, 0.65, -0.78),
    new THREE.Vector3(0, rearHaunchY + 0.03, -1.55),
    new THREE.Vector3(0, tailEdgeY, -2.32),
  ]);

  const shoulderHeightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, nosePeak * 0.68, 2.38),
    new THREE.Vector3(0, fenderPeak * 0.86, 1.60),
    new THREE.Vector3(0, fenderPeak * 0.80, 1.05),
    new THREE.Vector3(0, shoulderMid, 0.35),
    new THREE.Vector3(0, 0.48, -0.45),
    new THREE.Vector3(0, rearHaunchY, -1.55),
    new THREE.Vector3(0, tailEdgeY * 0.92, -2.32),
  ]);

  // Sculpted planform with recessed wheel-well pockets at z=+1.60 and z=-1.60 so tires NEVER slice body
  const halfWidthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, 0, 2.38), // Split blade nose
    new THREE.Vector3(0.76, 0, 2.02),
    new THREE.Vector3(0.62, 0, 1.60), // Front wheel well pocket (inner clearance for front tires)
    new THREE.Vector3(0.80, 0, 1.02), // Front fender trailing fairings
    new THREE.Vector3(0.92, 0, 0.28), // Curved sidepod shoulder
    new THREE.Vector3(0.72, 0, -0.68), // Coke-bottle waist taper
    new THREE.Vector3(0.56, 0, -1.60), // Rear wheel well pocket (clearance for wide rear tires)
    new THREE.Vector3(0.82, 0, -2.06), // Rear deck haunch flare
    new THREE.Vector3(tailHalfW, 0, -2.32),
  ]);

  const stations = 48;
  const halfRing = 18;
  const fullRing = halfRing * 2;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= stations; s++) {
    const t = s / stations;
    const z = THREE.MathUtils.lerp(2.38, -2.32, t);

    const topP = spineTopCurve.getPointAt(t);
    const shP = shoulderHeightCurve.getPointAt(t);
    const wP = halfWidthCurve.getPointAt(t);

    const halfW = wP.x;
    const yTop = topP.y;
    const yShoulder = shP.y;

    const bladeFactor = Math.max(0, (z - 1.80) / 0.58);
    const intakeDip =
      z > -0.15 && z < 0.55 ? Math.sin(((z + 0.15) / 0.70) * Math.PI) * 0.095 : 0;
    const venturiLift = z < -0.35 ? Math.pow((-0.35 - z) / 1.97, 1.35) * 0.23 : 0;
    const floorBaseY = 0.065 + bladeFactor * 0.03;

    const rightPts: [number, number][] = [];
    for (let r = 0; r <= halfRing; r++) {
      const u = r / halfRing;
      const theta = u * Math.PI;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = r === 0 || r === halfRing ? 0 : halfW * Math.pow(Math.max(0, sinT), 0.62);
      if (u > 0.28 && u < 0.72) {
        const mid = 1 - Math.abs(u - 0.5) / 0.22;
        x = Math.max(0.02, x - intakeDip * mid);
      }
      if (r > 0 && r <= 2 && bladeFactor > 0.1) {
        x *= 1 - bladeFactor * 0.15;
      }

      let y: number;
      if (cosT >= 0) {
        const k = Math.pow(cosT, 0.78);
        y = THREE.MathUtils.lerp(yShoulder, yTop, k);
        if (r <= 3 && bladeFactor > 0) {
          y -= bladeFactor * (1 - r / 3) * 0.09;
        }
      } else {
        const k = Math.pow(-cosT, 0.60);
        const channelProfile =
          u > 0.64 && u < 0.94
            ? Math.sin(((u - 0.64) / 0.30) * Math.PI) * venturiLift
            : 0;
        y = THREE.MathUtils.lerp(yShoulder, floorBaseY + channelProfile, k);
      }

      rightPts.push([x, y]);
    }

    for (let r = 0; r < fullRing; r++) {
      if (r <= halfRing) {
        const [rx, ry] = rightPts[r];
        positions.push(rx, ry, z);
      } else {
        const mirrorIdx = fullRing - r;
        const [rx, ry] = rightPts[mirrorIdx];
        positions.push(-rx, ry, z);
      }
      uvs.push(r / fullRing, t);
    }
  }

  for (let s = 0; s < stations; s++) {
    for (let r = 0; r < fullRing; r++) {
      const nr = (r + 1) % fullRing;
      const a = s * fullRing + r;
      const b = (s + 1) * fullRing + r;
      const c = (s + 1) * fullRing + nr;
      const d = s * fullRing + nr;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const capEnd = (stationIdx: number, zOffset: number, flip: boolean) => {
    const ringStart = stationIdx * fullRing;
    let cy = 0;
    for (let r = 0; r < fullRing; r++) {
      cy += positions[(ringStart + r) * 3 + 1];
    }
    const centerIdx = positions.length / 3;
    const baseZ = positions[ringStart * 3 + 2];
    positions.push(0, cy / fullRing, baseZ + zOffset);
    uvs.push(0.5, flip ? 0 : 1);
    for (let r = 0; r < fullRing; r++) {
      const nr = (r + 1) % fullRing;
      if (flip) indices.push(centerIdx, ringStart + nr, ringStart + r);
      else indices.push(centerIdx, ringStart + r, ringStart + nr);
    }
  };
  capEnd(0, 0.015, true);
  capEnd(stations, -0.015, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  smoothCenterlineNormals(geo);

  // Perceptually uniform diverging CFD Cp colormap
  const normAttr = geo.getAttribute('normal');
  const colors = new Float32Array(normAttr.count * 3);
  const cool = new THREE.Color('#2563eb');
  const neutral = new THREE.Color('#cbd5e1');
  const warm = new THREE.Color('#f97316');
  const tmp = new THREE.Color();

  for (let i = 0; i < normAttr.count; i++) {
    const nz = normAttr.getZ(i);
    const ny = normAttr.getY(i);
    const cp = THREE.MathUtils.clamp(0.48 + nz * 0.68 - Math.max(0, ny) * 0.42, 0, 1);
    if (cp < 0.5) tmp.copy(cool).lerp(neutral, cp * 2);
    else tmp.copy(neutral).lerp(warm, (cp - 0.5) * 2);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  return geo;
}

/**
 * Teardrop glass cockpit canopy tapering smoothly from front cowl into the dorsal spine.
 */
export function buildForgeArcCanopyGeometry(
  noseHeight: number,
  cabinRake: number,
  tailTaper: number
): THREE.BufferGeometry {
  const cowlY = 0.47 + noseHeight * 0.08;
  const apexY = 0.90 + cabinRake * 0.18;
  const spineTailY = 0.58 - (tailTaper - 0.25) * 0.10;

  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, cowlY - 0.01, 1.04), // Smooth tapered nose tip into hood
    new THREE.Vector3(0, cowlY + 0.16, 0.54),
    new THREE.Vector3(0, apexY, -0.16 + (0.45 - cabinRake) * 0.22),
    new THREE.Vector3(0, apexY - 0.08, -0.82),
    new THREE.Vector3(0, spineTailY + 0.09, -1.48),
    new THREE.Vector3(0, spineTailY - 0.02, -1.98),
  ]);

  const widthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, cowlY - 0.02, 1.04), // Tapered leading teardrop tip
    new THREE.Vector3(0.46, cowlY, 0.54),
    new THREE.Vector3(0.58, 0.52, -0.16),
    new THREE.Vector3(0.48, 0.54, -0.82),
    new THREE.Vector3(0.24, 0.54, -1.48),
    new THREE.Vector3(0.06, 0.50, -1.98),
  ]);

  const stations = 28;
  const halfRing = 12;
  const fullRing = halfRing * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= stations; s++) {
    const t = s / stations;
    const topP = spineCurve.getPointAt(t);
    const sideP = widthCurve.getPointAt(t);
    const z = topP.z;

    const rightPts: [number, number][] = [];
    for (let r = 0; r <= halfRing; r++) {
      const a = (r / halfRing) * Math.PI;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const x = r === 0 || r === halfRing ? 0 : sideP.x * Math.pow(Math.max(0, sinA), 0.72);
      const y =
        cosA >= 0
          ? THREE.MathUtils.lerp(sideP.y, topP.y, Math.pow(cosA, 0.82))
          : THREE.MathUtils.lerp(sideP.y, sideP.y - 0.05, Math.pow(-cosA, 0.7));
      rightPts.push([x, y]);
    }

    for (let r = 0; r < fullRing; r++) {
      if (r <= halfRing) {
        const [rx, ry] = rightPts[r];
        positions.push(rx, ry, z);
      } else {
        const [rx, ry] = rightPts[fullRing - r];
        positions.push(-rx, ry, z);
      }
      uvs.push(r / fullRing, t);
    }
  }

  for (let s = 0; s < stations; s++) {
    for (let r = 0; r < fullRing; r++) {
      const nr = (r + 1) % fullRing;
      const a = s * fullRing + r;
      const b = (s + 1) * fullRing + r;
      const c = (s + 1) * fullRing + nr;
      const d = s * fullRing + nr;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  smoothCenterlineNormals(geo);

  const normAttr = geo.getAttribute('normal');
  const colors = new Float32Array(normAttr.count * 3);
  const cool = new THREE.Color('#2563eb');
  const neutral = new THREE.Color('#cbd5e1');
  const warm = new THREE.Color('#f97316');
  const tmp = new THREE.Color();
  for (let i = 0; i < normAttr.count; i++) {
    const nz = normAttr.getZ(i);
    const ny = normAttr.getY(i);
    const cp = THREE.MathUtils.clamp(0.45 + nz * 0.72 - Math.max(0, ny) * 0.44, 0, 1);
    if (cp < 0.5) tmp.copy(cool).lerp(neutral, cp * 2);
    else tmp.copy(neutral).lerp(warm, (cp - 0.5) * 2);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  ensureSafeUvs(geo);
  return geo;
}

export function buildHaloArchGeometries(cabinRake: number): {
  leftStrut: THREE.BufferGeometry;
  rightStrut: THREE.BufferGeometry;
  centerPillar: THREE.BufferGeometry;
} {
  const apexY = 0.87 + cabinRake * 0.16;
  const centerPillar = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.50, 0.74),
      new THREE.Vector3(0, 0.68, 0.42),
      new THREE.Vector3(0, apexY - 0.04, 0.06),
    ]),
    14,
    0.024,
    10,
    false
  );
  const leftStrut = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, apexY - 0.04, 0.06),
      new THREE.Vector3(-0.34, apexY - 0.06, -0.25),
      new THREE.Vector3(-0.40, 0.60, -0.78),
    ]),
    16,
    0.022,
    10,
    false
  );
  const rightStrut = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, apexY - 0.04, 0.06),
      new THREE.Vector3(0.34, apexY - 0.06, -0.25),
      new THREE.Vector3(0.40, 0.60, -0.78),
    ]),
    16,
    0.022,
    10,
    false
  );

  return { leftStrut, rightStrut, centerPillar };
}

export function buildExhaustPipingGeometries(): THREE.BufferGeometry[] {
  return [-1, 1].map((side) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.24, 0.34, -0.82),
        new THREE.Vector3(side * 0.30, 0.30, -1.35),
        new THREE.Vector3(side * 0.22, 0.34, -1.92),
        new THREE.Vector3(side * 0.19, 0.36, -2.32),
      ]),
      20,
      0.034,
      12,
      false
    )
  );
}
