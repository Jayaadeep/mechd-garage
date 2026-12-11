import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getCylinderCount,
  solveSliderCrank,
} from '../../simulation/engineMath';
import { useStudioStore } from '../../store/useStudioStore';
import { CadMaterial, usePartSelectHandler } from '../canvas/DraftingMaterials';
import { ExplodedPart, TechnicalCenterline, TechnicalHatchDisc } from '../canvas/TechnicalLineArt';
import { ENGINE_EXPLODED_PARTS } from '../sketch/explodedCatalog';

interface CylinderSpec {
  id: number;
  bank: -1 | 0 | 1; // 0 = inline, -1 = left bank, 1 = right bank
  zPos: number;
  phaseOffsetRad: number;
}

export function EngineAssembly({
  position = [0, 0, 0],
  scale = 1,
  nestedInVehicle = false,
}: {
  position?: [number, number, number];
  scale?: number;
  nestedInVehicle?: boolean;
}) {
  const engine = useStudioStore((s) => s.engine);
  const mode = useStudioStore((s) => s.mode);
  const simRunning = useStudioStore((s) => s.simRunning);
  const sketchCenterlines = useStudioStore((s) => s.sketchCenterlines);
  const powerHp = useStudioStore((s) => s.telemetry.powerHp);

  const onSelectBlock = usePartSelectHandler('engineBlock');
  const onSelectValveCover = usePartSelectHandler('valveCover');

  const crankAngleRef = useRef(0);
  const crankGroupRef = useRef<THREE.Group>(null);
  const flywheelRef = useRef<THREE.Mesh>(null);
  const camRefs = useRef<(THREE.Mesh | null)[]>([]);
  const turboWheelRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pistonRefs = useRef<(THREE.Group | null)[]>([]);
  const rodRefs = useRef<(THREE.Group | null)[]>([]);
  const flameRefs = useRef<(THREE.Mesh | null)[]>([]);

  const boreM = engine.boreMm * 0.001;
  const strokeM = engine.strokeMm * 0.001;
  const crankRadius = strokeM / 2;
  const rodLength = strokeM * 1.65;
  const cylCount = getCylinderCount(engine.layout);
  const isV = engine.layout !== 'inline4';
  const halfVRad = isV ? THREE.MathUtils.degToRad(engine.vAngleDeg / 2) : 0;
  const borePitch = boreM * 1.24;

  const cylinders = useMemo<CylinderSpec[]>(() => {
    const specs: CylinderSpec[] = [];
    if (engine.layout === 'inline4') {
      const phases = [0, Math.PI, Math.PI, 0];
      for (let i = 0; i < 4; i++) {
        specs.push({
          id: i,
          bank: 0,
          zPos: (i - 1.5) * borePitch,
          phaseOffsetRad: phases[i],
        });
      }
    } else if (engine.layout === 'v6') {
      const pairs = 3;
      const bankPhases = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
      for (let i = 0; i < pairs; i++) {
        const zBase = (i - 1) * borePitch * 1.08;
        specs.push({
          id: i * 2,
          bank: -1,
          zPos: zBase - boreM * 0.14,
          phaseOffsetRad: bankPhases[i],
        });
        specs.push({
          id: i * 2 + 1,
          bank: 1,
          zPos: zBase + boreM * 0.14,
          phaseOffsetRad: bankPhases[i] + Math.PI / 3,
        });
      }
    } else {
      const pairs = 4;
      const bankPhases = [0, Math.PI / 2, (3 * Math.PI) / 2, Math.PI];
      for (let i = 0; i < pairs; i++) {
        const zBase = (i - 1.5) * borePitch * 1.06;
        specs.push({
          id: i * 2,
          bank: -1,
          zPos: zBase - boreM * 0.13,
          phaseOffsetRad: bankPhases[i],
        });
        specs.push({
          id: i * 2 + 1,
          bank: 1,
          zPos: zBase + boreM * 0.13,
          phaseOffsetRad: bankPhases[i] + Math.PI / 2,
        });
      }
    }
    return specs;
  }, [engine.layout, borePitch, boreM]);

  const blockLength =
    (isV ? cylCount / 2 : cylCount) * borePitch + boreM * 0.85;
  const deckHeight = rodLength + crankRadius + boreM * 0.55;

  useFrame((_, delta) => {
    const liveRpm = useStudioStore.getState().telemetry.rpm;
    if (simRunning) {
      const visualRpm = Math.min(liveRpm, 2400 + (liveRpm - 2400) * 0.18);
      const radPerSec = (visualRpm / 60) * Math.PI * 2;
      crankAngleRef.current = (crankAngleRef.current + radPerSec * delta) % (Math.PI * 4);
    }

    const theta = crankAngleRef.current;
    if (crankGroupRef.current) {
      crankGroupRef.current.rotation.z = -theta;
    }
    if (flywheelRef.current) {
      flywheelRef.current.rotation.z = -theta;
    }
    // 4-stroke camshafts rotate at exactly 0.5x crankshaft speed
    camRefs.current.forEach((cam) => {
      if (cam) cam.rotation.y = -theta * 0.5;
    });
    // Turbocharger compressor spins rapidly
    turboWheelRefs.current.forEach((tw) => {
      if (tw && simRunning) tw.rotation.y += delta * (8 + (liveRpm / 1000) * 4);
    });

    cylinders.forEach((cyl, idx) => {
      const bankOffset = cyl.bank * halfVRad;
      const localTheta = theta + cyl.phaseOffsetRad - bankOffset;
      const { pistonOffset, rodTiltRad } = solveSliderCrank(
        localTheta,
        crankRadius,
        rodLength
      );

      const piston = pistonRefs.current[idx];
      if (piston) {
        piston.position.y = pistonOffset;
      }

      const rod = rodRefs.current[idx];
      if (rod) {
        const pinX = crankRadius * Math.sin(localTheta);
        const pinY = crankRadius * Math.cos(localTheta);
        rod.position.set(pinX, pinY, 0);
        rod.rotation.z = rodTiltRad;
      }

      const flame = flameRefs.current[idx];
      if (flame) {
        const cycleAngle =
          (((theta + cyl.phaseOffsetRad) % (Math.PI * 4)) + Math.PI * 4) %
          (Math.PI * 4);
        const distFromTdc = Math.min(cycleAngle, Math.PI * 4 - cycleAngle);
        const intensity =
          distFromTdc < 0.55
            ? (1 - distFromTdc / 0.55) * (0.4 + liveRpm / 10000)
            : 0;
        flame.visible = intensity > 0.04 && mode !== 'sketch';
        flame.scale.setScalar(0.85 + intensity * 0.35);
      }
    });
  });

  const crankCenterY = boreM * 1.1;
  const headerGlow = mode === 'dyno' ? Math.max(0, Math.min(1.4, (powerHp - 220) / 380)) : 0;
  const banks = isV ? ([-1, 1] as const) : ([0] as const);

  const wrapPart = (
    partId: string,
    explodeVector: [number, number, number],
    anchorOffset: [number, number, number],
    children: React.ReactNode
  ) => {
    if (nestedInVehicle) return <>{children}</>;
    const meta = ENGINE_EXPLODED_PARTS[partId];
    return (
      <ExplodedPart
        partId={partId}
        explodeVector={explodeVector}
        stagger={meta?.stagger ?? [0, 0.75]}
        anchorOffset={anchorOffset}
      >
        {children}
      </ExplodedPart>
    );
  };

  return (
    <group position={position} scale={scale} name="EngineAssembly">
      {/* Crankshaft Rotational Centerline in Sketch Mode */}
      {mode === 'sketch' && !nestedInVehicle && sketchCenterlines && (
        <TechnicalCenterline
          start={[0, crankCenterY, -blockLength * 0.95]}
          end={[0, crankCenterY, blockLength * 0.95]}
          opacity={0.55}
        />
      )}

      {/* Cylinder Block & Crankcase */}
      {wrapPart(
        'block',
        ENGINE_EXPLODED_PARTS.block.vector,
        [0, crankCenterY * 0.75, 0],
        <mesh
          position={[0, crankCenterY * 0.55, 0]}
          onClick={onSelectBlock}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[boreM * (isV ? 2.4 : 1.5), crankCenterY * 1.05, blockLength]}
          />
          <CadMaterial partId="engineBlock" xrayAlpha={mode === 'dyno' ? 0.32 : 1} edgeThreshold={26} />
        </mesh>
      )}

      {/* Finned Dry-Sump Oil Pan */}
      {wrapPart(
        'oil_pan',
        ENGINE_EXPLODED_PARTS.oil_pan.vector,
        [0, boreM * 0.14, 0],
        <mesh position={[0, boreM * 0.14, 0]} onClick={onSelectBlock}>
          <boxGeometry args={[boreM * (isV ? 2.1 : 1.3), boreM * 0.28, blockLength * 0.92]} />
          <CadMaterial overrideColor="#1e293b" overrideFinish="brushed" edgeThreshold={26} />
        </mesh>
      )}

      {/* Billet Flywheel + Starter Ring Knurl/Hatch Detail */}
      {wrapPart(
        'flywheel',
        ENGINE_EXPLODED_PARTS.flywheel.vector,
        [0, crankCenterY, -blockLength / 2 - boreM * 0.25],
        <group>
          <mesh
            ref={flywheelRef}
            position={[0, crankCenterY, -blockLength / 2 - boreM * 0.25]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <cylinderGeometry args={[boreM * 1.35, boreM * 1.35, boreM * 0.22, 32]} />
            <CadMaterial overrideColor="#475569" overrideFinish="brushed" edgeThreshold={28} />
          </mesh>
          {mode === 'sketch' && !nestedInVehicle && (
            <TechnicalHatchDisc
              radius={boreM * 1.24}
              position={[0, crankCenterY, -blockLength / 2 - boreM * 0.37]}
              rotation={[0, 0, 0.55]}
              spacing={0.015}
            />
          )}
        </group>
      )}

      {/* Front Crank Pulley */}
      {wrapPart(
        'crankshaft',
        ENGINE_EXPLODED_PARTS.crankshaft.vector,
        [0, crankCenterY, blockLength / 2 + boreM * 0.18],
        <mesh
          position={[0, crankCenterY, blockLength / 2 + boreM * 0.18]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[boreM * 0.55, boreM * 0.55, boreM * 0.16, 20]} />
          <CadMaterial overrideColor="#334155" overrideFinish="brushed" edgeThreshold={28} />
        </mesh>
      )}

      {/* Main Crankshaft Axis */}
      <group position={[0, crankCenterY, 0]}>
        {wrapPart(
          'crankshaft',
          ENGINE_EXPLODED_PARTS.crankshaft.vector,
          [0, 0, 0],
          <group ref={crankGroupRef}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry
                args={[boreM * 0.22, boreM * 0.22, blockLength + boreM * 0.4, 16]}
              />
              <CadMaterial overrideColor="#cbd5e1" overrideFinish="brushed" />
            </mesh>
            {cylinders.map((cyl) => {
              const bankAngle = cyl.bank * halfVRad;
              const pinAngle = cyl.phaseOffsetRad - bankAngle;
              const px = crankRadius * Math.sin(pinAngle);
              const py = crankRadius * Math.cos(pinAngle);
              return (
                <group key={`pin-${cyl.id}`} position={[0, 0, cyl.zPos]}>
                  <mesh
                    position={[px * 0.45, py * 0.45, 0]}
                    rotation={[0, 0, -pinAngle]}
                  >
                    <boxGeometry
                      args={[boreM * 0.36, crankRadius * 1.7, boreM * 0.14]}
                    />
                    <CadMaterial overrideColor="#64748b" overrideFinish="brushed" />
                  </mesh>
                  <mesh position={[px, py, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[boreM * 0.15, boreM * 0.15, boreM * 0.32, 12]} />
                    <CadMaterial overrideColor="#e2e8f0" overrideFinish="metallic" />
                  </mesh>
                </group>
              );
            })}
          </group>
        )}

        {/* Cylinders, Pistons, Connecting Rods & Exhaust Runners */}
        {cylinders.map((cyl, idx) => {
          const bankTilt = -cyl.bank * halfVRad;
          const exhaustSide = cyl.bank === 0 ? 1 : cyl.bank;
          return (
            <group
              key={`cyl-${cyl.id}`}
              position={[0, 0, cyl.zPos]}
              rotation={[0, 0, bankTilt]}
            >
              {/* Cylinder Sleeve (belongs to block assembly) */}
              {wrapPart(
                'block',
                ENGINE_EXPLODED_PARTS.block.vector,
                [0, deckHeight * 0.56, 0],
                <mesh position={[0, deckHeight * 0.56, 0]}>
                  <cylinderGeometry
                    args={[
                      boreM * 0.52,
                      boreM * 0.52,
                      strokeM + boreM * 0.55,
                      24,
                      1,
                      true,
                    ]}
                  />
                  <CadMaterial
                    partId="engineBlock"
                    xrayAlpha={mode === 'dyno' ? 0.22 : mode === 'sketch' ? 0.38 : 0.22}
                    doubleSide
                  />
                </mesh>
              )}

              {/* Connecting Rod */}
              {wrapPart(
                'con_rods',
                ENGINE_EXPLODED_PARTS.con_rods.vector,
                [0, rodLength * 0.5, 0],
                <group
                  ref={(el) => {
                    rodRefs.current[idx] = el;
                  }}
                >
                  <mesh position={[0, rodLength / 2, 0]}>
                    <boxGeometry args={[boreM * 0.14, rodLength, boreM * 0.14]} />
                    <CadMaterial overrideColor="#94a3b8" overrideFinish="brushed" />
                  </mesh>
                </group>
              )}

              {/* Piston Head + Rings */}
              {wrapPart(
                'pistons',
                ENGINE_EXPLODED_PARTS.pistons.vector,
                [0, deckHeight * 0.72, 0],
                <group
                  ref={(el) => {
                    pistonRefs.current[idx] = el;
                  }}
                >
                  <mesh position={[0, 0, 0]} castShadow>
                    <cylinderGeometry
                      args={[boreM * 0.48, boreM * 0.48, boreM * 0.42, 20]}
                    />
                    <CadMaterial overrideColor="#e2e8f0" overrideFinish="metallic" edgeThreshold={26} />
                  </mesh>
                  <mesh position={[0, boreM * 0.13, 0]}>
                    <torusGeometry args={[boreM * 0.485, boreM * 0.02, 8, 24]} />
                    <CadMaterial overrideColor="#1e293b" overrideFinish="matte" />
                  </mesh>
                </group>
              )}

              {/* Tubular Exhaust Header Runner */}
              {wrapPart(
                'exhaust_manifold',
                [exhaustSide * 0.26, 0.14, 0],
                [exhaustSide * boreM * 0.85, deckHeight + boreM * 0.16, 0],
                <mesh
                  position={[exhaustSide * boreM * 0.78, deckHeight + boreM * 0.16, 0]}
                  rotation={[0, 0, -exhaustSide * 0.65]}
                >
                  <cylinderGeometry args={[boreM * 0.13, boreM * 0.13, boreM * 0.72, 10]} />
                  <CadMaterial
                    overrideColor="#94a3b8"
                    overrideFinish="brushed"
                    emissiveColor="#f97316"
                    emissiveIntensity={headerGlow}
                  />
                </mesh>
              )}

              {/* Combustion Flash (hidden in Sketch) */}
              <mesh
                ref={(el) => {
                  flameRefs.current[idx] = el;
                }}
                position={[0, deckHeight - boreM * 0.15, 0]}
                visible={false}
              >
                <sphereGeometry args={[boreM * 0.36, 12, 12]} />
                <meshBasicMaterial color="#fb923c" transparent opacity={0.85} />
              </mesh>
            </group>
          );
        })}

        {/* Cylinder Banks, Overhead Camshafts & Valve Covers */}
        {banks.map((bank, bIdx) => (
          <group key={`bank-${bank}`} rotation={[0, 0, -bank * halfVRad]}>
            {/* Cylinder Head */}
            {wrapPart(
              'cyl_head',
              ENGINE_EXPLODED_PARTS.cyl_head.vector,
              [0, deckHeight + boreM * 0.22, 0],
              <mesh
                position={[0, deckHeight + boreM * 0.22, 0]}
                onClick={onSelectBlock}
                castShadow
              >
                <boxGeometry
                  args={[boreM * 1.18, boreM * 0.45, blockLength * 0.96]}
                />
                <CadMaterial
                  partId="engineBlock"
                  xrayAlpha={mode === 'dyno' ? 0.45 : 1}
                  edgeThreshold={26}
                />
              </mesh>
            )}

            {/* Overhead Camshaft */}
            {wrapPart(
              'camshafts',
              ENGINE_EXPLODED_PARTS.camshafts.vector,
              [0, deckHeight + boreM * 0.48, 0],
              <mesh
                ref={(el) => {
                  camRefs.current[bIdx] = el;
                }}
                position={[0, deckHeight + boreM * 0.48, blockLength * 0.04]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[boreM * 0.14, boreM * 0.14, blockLength * 0.98, 12]} />
                <CadMaterial overrideColor="#cbd5e1" overrideFinish="brushed" edgeThreshold={28} />
              </mesh>
            )}

            {/* Valve Cover & Valvetrain Housing */}
            {wrapPart(
              'valves',
              ENGINE_EXPLODED_PARTS.valves.vector,
              [0, deckHeight + boreM * 0.60, 0],
              <mesh
                position={[0, deckHeight + boreM * 0.60, 0]}
                onClick={onSelectValveCover}
                castShadow
              >
                <boxGeometry
                  args={[boreM * 0.98, boreM * 0.24, blockLength * 0.92]}
                />
                <CadMaterial
                  partId="valveCover"
                  xrayAlpha={mode === 'dyno' ? 0.65 : 1}
                  edgeThreshold={26}
                />
              </mesh>
            )}
          </group>
        ))}

        {/* Carbon Intake Plenum */}
        {wrapPart(
          'intake',
          ENGINE_EXPLODED_PARTS.intake.vector,
          [0, deckHeight + boreM * (isV ? 0.64 : 0.72), 0],
          <mesh
            position={[0, deckHeight + boreM * (isV ? 0.64 : 0.72), 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <cylinderGeometry
              args={[boreM * 0.36, boreM * 0.36, blockLength * 0.85, 16]}
            />
            <CadMaterial overrideColor="#1e293b" overrideFinish="carbon" edgeThreshold={28} />
          </mesh>
        )}

        {/* Turbocharger Assemblies with Spinning Compressor Wheels */}
        {engine.aspiration !== 'na' && (
          <group>
            {(engine.aspiration === 'twin_turbo' ? [1, -1] : [1]).map((side, tIdx) => (
              <group key={`turbo-${side}`}>
                {wrapPart(
                  'turbo',
                  [
                    side * ENGINE_EXPLODED_PARTS.turbo.vector[0],
                    ENGINE_EXPLODED_PARTS.turbo.vector[1],
                    ENGINE_EXPLODED_PARTS.turbo.vector[2],
                  ],
                  [side * boreM * (isV ? 1.38 : 0.98), deckHeight * 0.65, blockLength * 0.22],
                  <group
                    position={[
                      side * boreM * (isV ? 1.38 : 0.98),
                      deckHeight * 0.65,
                      blockLength * 0.22,
                    ]}
                  >
                    {mode === 'sketch' && !nestedInVehicle && sketchCenterlines && (
                      <TechnicalCenterline
                        start={[0, 0, -boreM * 0.6]}
                        end={[0, 0, boreM * 0.85]}
                        opacity={0.45}
                      />
                    )}
                    <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                      <torusGeometry args={[boreM * 0.36, boreM * 0.15, 12, 20]} />
                      <CadMaterial overrideColor="#94a3b8" overrideFinish="brushed" edgeThreshold={30} />
                    </mesh>
                    <mesh
                      ref={(el) => {
                        turboWheelRefs.current[tIdx] = el;
                      }}
                      position={[0, 0, boreM * 0.12]}
                      rotation={[Math.PI / 2, 0, 0]}
                    >
                      <cylinderGeometry args={[boreM * 0.22, boreM * 0.08, boreM * 0.08, 8]} />
                      <CadMaterial overrideColor="#38bdf8" overrideFinish="metallic" edgeThreshold={28} />
                    </mesh>
                  </group>
                )}
              </group>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}
