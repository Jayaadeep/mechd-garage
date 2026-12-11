import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStudioStore } from '../../store/useStudioStore';

const STREAM_COUNT = 240;

interface StreamParticle {
  laneX: number;
  baseY: number;
  z: number;
  speedJitter: number;
}

function sampleStreamlineY(
  z: number,
  laneX: number,
  baseY: number,
  noseHeight: number,
  cabinRake: number,
  tailTaper: number,
  rideHeightMm: number,
  rearWingAngleDeg: number
): { y: number; pitch: number; stress: number } {
  const rideM = rideHeightMm * 0.001;
  const roofPeak = 0.90 + cabinRake * 0.18 + rideM;
  const hoodPeak = 0.44 + noseHeight * 0.22 + rideM;

  let yDeflect = baseY;
  let pitch = 0;
  let stress = 0;

  if (Math.abs(laneX) < 1.0 && z > -2.7 && z < 2.7) {
    if (z > 0.75) {
      const t = (2.7 - z) / 1.95;
      const targetY = Math.max(baseY, hoodPeak + 0.12);
      yDeflect = THREE.MathUtils.lerp(baseY, targetY, Math.sin(t * (Math.PI / 2)));
      pitch = -0.20 * (1 - t * 0.4);
      stress = noseHeight * 0.85;
    } else if (z > -0.9) {
      const t = (0.75 - z) / 1.65;
      const targetY = Math.max(baseY, roofPeak + 0.12);
      yDeflect = THREE.MathUtils.lerp(hoodPeak + 0.12, targetY, t);
      pitch = -0.16 * (1 - t);
      stress = cabinRake * 0.8;
    } else {
      const t = (-0.9 - z) / 1.8;
      const wingUpwash = (rearWingAngleDeg / 22) * 0.34;
      yDeflect = THREE.MathUtils.lerp(
        roofPeak + 0.12,
        baseY + 0.22 + wingUpwash,
        t
      );
      pitch = 0.22 - wingUpwash * 0.65;
      stress = (1 - tailTaper) * 0.65 + rearWingAngleDeg / 26;
    }
  }

  return { y: yDeflect, pitch, stress };
}

export function WindTunnelFX() {
  const mode = useStudioStore((s) => s.mode);
  const vehicle = useStudioStore((s) => s.vehicle);
  const simRunning = useStudioStore((s) => s.simRunning);

  const meshRef = useRef<THREE.InstancedMesh>(null);
  const gridLinesRef = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  // Real 3D TubeGeometry streamlines wrapping over the FORGE ARC silhouette + helical wingtip vortices
  const { tubeGeometries, vortexGeometries } = useMemo(() => {
    const lanes = [-0.62, -0.31, 0, 0.31, 0.62];
    const layers = [0.22, 0.48, 0.78];
    const tubes: { geo: THREE.BufferGeometry; color: string }[] = [];

    layers.forEach((baseY, lIdx) => {
      lanes.forEach((laneX) => {
        const pts: THREE.Vector3[] = [];
        for (let z = 3.5; z >= -3.6; z -= 0.35) {
          const { y } = sampleStreamlineY(
            z,
            laneX,
            baseY,
            vehicle.noseHeight,
            vehicle.cabinRake,
            vehicle.tailTaper,
            vehicle.rideHeightMm,
            vehicle.rearWingAngleDeg
          );
          // Slight lateral coke-bottle inward sweep behind sidepods
          const lateralPull =
            z < 0 && z > -1.4 && Math.abs(laneX) > 0.2
              ? laneX * 0.88
              : laneX;
          pts.push(new THREE.Vector3(lateralPull, y, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const geo = new THREE.TubeGeometry(curve, 36, 0.0055, 6, false);
        tubes.push({
          geo,
          color: lIdx === 0 ? '#38bdf8' : lIdx === 1 ? '#22d3ee' : '#818cf8',
        });
      });
    });

    // Wingtip vortex spirals trailing off left & right rear wing endplates
    const wingY = 0.88 + vehicle.rideHeightMm * 0.001;
    const vortices = [-1, 1].map((side) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const z = -2.15 - t * 2.1;
        const radius = 0.03 + t * 0.14;
        const angle = t * Math.PI * 5 * side;
        pts.push(
          new THREE.Vector3(
            side * 0.94 + Math.cos(angle) * radius,
            wingY - t * 0.08 + Math.sin(angle) * radius,
            z
          )
        );
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.0065, 6, false);
    });

    return { tubeGeometries: tubes, vortexGeometries: vortices };
  }, [
    vehicle.noseHeight,
    vehicle.cabinRake,
    vehicle.tailTaper,
    vehicle.rideHeightMm,
    vehicle.rearWingAngleDeg,
  ]);

  useEffect(() => {
    return () => {
      tubeGeometries.forEach((t) => t.geo.dispose());
      vortexGeometries.forEach((g) => g.dispose());
    };
  }, [tubeGeometries, vortexGeometries]);

  const particles = useMemo<StreamParticle[]>(() => {
    const arr: StreamParticle[] = [];
    for (let i = 0; i < STREAM_COUNT; i++) {
      const lane = ((i % 9) - 4) * 0.22;
      const layer = Math.floor(i / 9) % 4;
      arr.push({
        laneX: lane,
        baseY: 0.20 + layer * 0.26,
        z: 4.5 - (i / STREAM_COUNT) * 9,
        speedJitter: 0.92 + (i % 7) * 0.025,
      });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (mode !== 'windtunnel') return;

    const telemetry = useStudioStore.getState().telemetry;
    const speedMs = Math.max(12, telemetry.speedKmh / 3.6);
    const flowScale = simRunning ? speedMs * 0.26 : 0;

    if (gridLinesRef.current && simRunning) {
      gridLinesRef.current.position.z -= speedMs * delta * 0.35;
      if (gridLinesRef.current.position.z < -2) {
        gridLinesRef.current.position.z += 2;
      }
    }

    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < STREAM_COUNT; i++) {
      const p = particles[i];
      p.z -= flowScale * p.speedJitter * delta;
      if (p.z < -4.5) p.z = 4.5;

      const { y, pitch, stress } = sampleStreamlineY(
        p.z,
        p.laneX,
        p.baseY,
        vehicle.noseHeight,
        vehicle.cabinRake,
        vehicle.tailTaper,
        vehicle.rideHeightMm,
        vehicle.rearWingAngleDeg
      );

      dummy.position.set(p.laneX, y, p.z);
      dummy.rotation.set(pitch, 0, 0);
      const streakLength = 0.25 + Math.min(0.95, telemetry.speedKmh / 300);
      dummy.scale.set(1, 1, streakLength);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const heat = Math.min(1, Math.max(0, stress));
      color.setRGB(0.15 + heat * 0.85, 0.85 - heat * 0.45, 1.0 - heat * 0.85);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  if (mode !== 'windtunnel') return null;

  return (
    <group>
      {/* 3D Tube Streamlines */}
      {tubeGeometries.map((t, idx) => (
        <mesh key={`tube-${idx}`} geometry={t.geo}>
          <meshBasicMaterial color={t.color} transparent opacity={0.34} />
        </mesh>
      ))}

      {/* Wingtip Vortex Shedding Spirals */}
      {vortexGeometries.map((geo, idx) => (
        <mesh key={`vortex-${idx}`} geometry={geo}>
          <meshBasicMaterial color="#f97316" transparent opacity={0.45} />
        </mesh>
      ))}

      {/* Dynamic Velocity Streak Particles */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, STREAM_COUNT]}>
        <boxGeometry args={[0.011, 0.011, 0.38]} />
        <meshBasicMaterial toneMapped={false} transparent opacity={0.85} />
      </instancedMesh>

      {/* Rolling-Road Speed Stripes */}
      <group ref={gridLinesRef}>
        {Array.from({ length: 14 }).map((_, idx) => {
          const z = (idx - 7) * 2;
          return (
            <group key={`stripe-${idx}`} position={[0, 0.004, z]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.11, 0.85]} />
                <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} />
              </mesh>
              <mesh position={[-2.4, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.05, 1.4]} />
                <meshBasicMaterial color="#1e293b" />
              </mesh>
              <mesh position={[2.4, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.05, 1.4]} />
                <meshBasicMaterial color="#1e293b" />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}
