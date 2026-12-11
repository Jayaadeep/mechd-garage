import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ARCHETYPE_BASELINES } from '../../catalog/archetypes';
import { CAR_EXPLODED_PARTS } from '../sketch/explodedCatalog';
import { ExplodedMeshAutoSplitter } from '../sketch/ExplodedMeshAutoSplitter';
import { useStudioStore } from '../../store/useStudioStore';
import { CadMaterial, usePartSelectHandler } from '../canvas/DraftingMaterials';
import {
  ExplodedPart,
  TechnicalCenterline,
  TechnicalHatchDisc,
} from '../canvas/TechnicalLineArt';
import {
  buildArchetypeBodyGeometry,
  buildArchetypeCanopyGeometry,
  getArchetypeSculptSpec,
} from './archetypeGeometry';
import { EngineAssembly } from './EngineAssembly';
import {
  buildLatheTireGeometry,
  buildNacaWingGeometry,
  buildRimBarrelGeometry,
} from './forgeArcGeometry';

/**
 * Bundled CC0 / MIT GLB Viewer with automatic mesh-splitting in Sketch mode.
 */
export function BundledModelVehicle({ modelUrl }: { modelUrl: string }) {
  const mode = useStudioStore((s) => s.mode);
  const gltf = useGLTF(modelUrl);
  const cloned = useMemo(() => {
    const c = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const targetLen = 4.2;
    const scale = size.z > 0.1 ? targetLen / Math.max(size.x, size.z) : 1;
    c.scale.setScalar(scale);
    c.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    return c;
  }, [gltf.scene]);

  if (mode === 'sketch') {
    return <ExplodedMeshAutoSplitter root={cloned} />;
  }

  return <primitive object={cloned} />;
}

/**
 * Multi-Archetype Parametric Vehicle Generator (Tier B):
 * Builds any vehicle class (sedan, muscle, pickup, SUV, open-wheel, LMP, hatchback, 1930s streamliner, motorcycle, etc.)
 * strictly from real physical dimensions while including all 14 exploded car parts + full internal engine.
 */
export function ArchetypeVehicle() {
  const vehicle = useStudioStore((s) => s.vehicle);
  const mode = useStudioStore((s) => s.mode);
  const subject = useStudioStore((s) => s.subject);
  const showXray = useStudioStore((s) => s.showXray);
  const sketchCenterlines = useStudioStore((s) => s.sketchCenterlines);
  const simRunning = useStudioStore((s) => s.simRunning);
  const powerHp = useStudioStore((s) => s.telemetry.powerHp);

  const onSelectBody = usePartSelectHandler('body');
  const onSelectWing = usePartSelectHandler('aeroWing');
  const onSelectWheels = usePartSelectHandler('wheels');
  const onSelectCalipers = usePartSelectHandler('calipers');

  const spinRefs = useRef<(THREE.Group | null)[]>([]);
  const chassisGroupRef = useRef<THREE.Group>(null);

  const arch = vehicle.archetype ?? 'sedan';
  const base = ARCHETYPE_BASELINES[arch];
  const spec = useMemo(() => getArchetypeSculptSpec(arch), [arch]);

  const lengthM = vehicle.lengthM ?? base.lengthM;
  const widthM = vehicle.widthM ?? base.widthM;
  const heightM = vehicle.heightM ?? base.heightM;
  const wheelbaseM = vehicle.wheelbaseM ?? base.wheelbaseM;
  const rideHeightM = vehicle.rideHeightMm * 0.001;

  const { bodyGeo, canopyGeo } = useMemo(() => {
    return {
      bodyGeo: buildArchetypeBodyGeometry({
        archetype: arch,
        lengthM,
        widthM,
        heightM,
        wheelbaseM,
        noseHeight: vehicle.noseHeight,
        cabinRake: vehicle.cabinRake,
        tailTaper: vehicle.tailTaper,
      }),
      canopyGeo: buildArchetypeCanopyGeometry({
        archetype: arch,
        lengthM,
        widthM,
        heightM,
        wheelbaseM,
        noseHeight: vehicle.noseHeight,
        cabinRake: vehicle.cabinRake,
        tailTaper: vehicle.tailTaper,
      }),
    };
  }, [
    arch,
    lengthM,
    widthM,
    heightM,
    wheelbaseM,
    vehicle.noseHeight,
    vehicle.cabinRake,
    vehicle.tailTaper,
  ]);

  useEffect(() => {
    return () => {
      bodyGeo.dispose();
      canopyGeo.dispose();
    };
  }, [bodyGeo, canopyGeo]);

  const wheelGeos = useMemo(() => {
    const r = spec.wheelRadiusM;
    const w = spec.wheelWidthM;
    return {
      tire: buildLatheTireGeometry(r, r * 0.68, w),
      barrel: buildRimBarrelGeometry(r * 0.71, w * 0.9),
      frontWing: buildNacaWingGeometry({ span: widthM * 0.92, chord: 0.24, camber: 0.04, thickness: 0.11 }),
      rearWing: buildNacaWingGeometry({ span: widthM * 0.88, chord: 0.28, camber: 0.06, thickness: 0.13 }),
    };
  }, [spec.wheelRadiusM, spec.wheelWidthM, widthM]);

  useEffect(() => {
    return () => {
      wheelGeos.tire.dispose();
      wheelGeos.barrel.dispose();
      wheelGeos.frontWing.dispose();
      wheelGeos.rearWing.dispose();
    };
  }, [wheelGeos]);

  useFrame((_, delta) => {
    const telemetry = useStudioStore.getState().telemetry;
    const speedMs = telemetry.speedKmh / 3.6;
    if (simRunning && mode === 'windtunnel') {
      const omega = speedMs / Math.max(0.18, spec.wheelRadiusM);
      spinRefs.current.forEach((g) => {
        if (g) g.rotation.x += omega * delta;
      });
    }
    if (chassisGroupRef.current) {
      const targetY =
        rideHeightM -
        (mode === 'windtunnel' ? Math.min(0.025, (telemetry.downforceN / 6000) * 0.025) : 0);
      chassisGroupRef.current.position.y = THREE.MathUtils.lerp(
        chassisGroupRef.current.position.y,
        targetY,
        0.16
      );
    }
  });

  const isXrayBody = showXray && subject === 'combined';
  const bodyAlpha = isXrayBody ? 0.24 : 1.0;

  const halfWb = Math.min(lengthM * 0.42, wheelbaseM * 0.5);
  const trackX = Math.max(0.0, widthM * 0.5 - spec.wheelWidthM * 0.48);
  const axleY = spec.wheelRadiusM;

  const wheelCoords: Array<{ x: number; y: number; z: number; side: -1 | 1; isRear: boolean }> =
    spec.isTwoWheeler
      ? [
          { x: 0, y: axleY, z: halfWb, side: 1, isRear: false },
          { x: 0, y: axleY, z: -halfWb, side: 1, isRear: true },
        ]
      : spec.isThreeWheeler
        ? [
            { x: 0, y: axleY, z: halfWb, side: 1, isRear: false },
            { x: -trackX, y: axleY, z: -halfWb, side: -1, isRear: true },
            { x: trackX, y: axleY, z: -halfWb, side: 1, isRear: true },
          ]
        : [
            { x: -trackX, y: axleY, z: halfWb, side: -1, isRear: false },
            { x: trackX, y: axleY, z: halfWb, side: 1, isRear: false },
            { x: -trackX, y: axleY, z: -halfWb, side: -1, isRear: true },
            { x: trackX, y: axleY, z: -halfWb, side: 1, isRear: true },
          ];

  const wingRad = THREE.MathUtils.degToRad(vehicle.rearWingAngleDeg);
  const showWing = spec.hasWing || vehicle.rearWingAngleDeg >= 5;
  const exhaustGlow = mode === 'windtunnel' ? Math.min(2.0, powerHp / 380) : 0;
  const engineZ = vehicle.drivetrain === 'FWD' || arch === 'sedan' || arch === 'pickup' || arch === 'suv' || arch === 'muscle_1960s' ? halfWb * 0.52 : -halfWb * 0.48;

  return (
    <group name="ArchetypeVehicleRoot">
      <group ref={chassisGroupRef} position={[0, rideHeightM, 0]}>
        {/* 1. Primary Class Fuselage / Body Shell */}
        <ExplodedPart
          partId="monocoque"
          explodeVector={CAR_EXPLODED_PARTS.monocoque.vector}
          stagger={CAR_EXPLODED_PARTS.monocoque.stagger}
          anchorOffset={[0, heightM * 0.48, 0]}
        >
          <mesh geometry={bodyGeo} onClick={onSelectBody} castShadow receiveShadow>
            <CadMaterial partId="body" xrayAlpha={bodyAlpha} edgeThreshold={26} cfdVertexColors />
          </mesh>
        </ExplodedPart>

        {/* 2. Class-Specific Greenhouse Glass Canopy / Cab */}
        <ExplodedPart
          partId="canopy"
          explodeVector={CAR_EXPLODED_PARTS.canopy.vector}
          stagger={CAR_EXPLODED_PARTS.canopy.stagger}
          anchorOffset={[0, heightM * 0.88, -lengthM * 0.05]}
        >
          <mesh geometry={canopyGeo} castShadow>
            <CadMaterial
              glass={mode !== 'sketch'}
              xrayAlpha={isXrayBody ? 0.18 : undefined}
              edgeThreshold={24}
              cfdVertexColors
            />
          </mesh>
        </ExplodedPart>

        {/* 3. Cockpit Seat & Driver Cell */}
        <ExplodedPart
          partId="cockpit"
          explodeVector={CAR_EXPLODED_PARTS.cockpit.vector}
          stagger={CAR_EXPLODED_PARTS.cockpit.stagger}
          anchorOffset={[0, heightM * 0.56, -lengthM * 0.04]}
        >
          <group position={[0, heightM * 0.44, -lengthM * 0.04]}>
            <mesh position={[0, 0.06, -0.08]} rotation={[-0.28, 0, 0]}>
              <boxGeometry args={[Math.min(0.42, widthM * 0.25), 0.36, 0.08]} />
              <CadMaterial overrideColor="#1e293b" overrideFinish="matte" edgeThreshold={28} />
            </mesh>
            <mesh position={[0, 0.28, -0.02]}>
              <sphereGeometry args={[0.105, 16, 12]} />
              <CadMaterial overrideColor="#f8fafc" overrideFinish="gloss" edgeThreshold={32} />
            </mesh>
          </group>
        </ExplodedPart>

        {/* 4. Front Fascia / Split Nose Light Blade */}
        <ExplodedPart
          partId="nose_blade"
          explodeVector={CAR_EXPLODED_PARTS.nose_blade.vector}
          stagger={CAR_EXPLODED_PARTS.nose_blade.stagger}
          anchorOffset={[0, heightM * 0.32, lengthM * 0.5]}
        >
          <mesh position={[0, heightM * 0.34, lengthM * 0.495]}>
            <boxGeometry args={[widthM * (spec.isOpenWheel ? 0.24 : 0.68), 0.045, 0.06]} />
            <CadMaterial
              overrideColor="#e0f2fe"
              overrideFinish="gloss"
              emissiveColor="#38bdf8"
              emissiveIntensity={mode === 'sketch' ? 0 : 2.2}
            />
          </mesh>
        </ExplodedPart>

        {/* 5. Front Aero Splitter / Bumper Lip */}
        <ExplodedPart
          partId="front_wing"
          explodeVector={CAR_EXPLODED_PARTS.front_wing.vector}
          stagger={CAR_EXPLODED_PARTS.front_wing.stagger}
          anchorOffset={[0, 0.1, lengthM * 0.52]}
        >
          <mesh
            geometry={wheelGeos.frontWing}
            position={[0, 0.08, lengthM * 0.5]}
            onClick={onSelectWing}
            castShadow
          >
            <CadMaterial partId="aeroWing" edgeThreshold={28} />
          </mesh>
        </ExplodedPart>

        {/* 6. Underfloor Structural Plank & Diffuser */}
        <ExplodedPart
          partId="diffuser"
          explodeVector={CAR_EXPLODED_PARTS.diffuser.vector}
          stagger={CAR_EXPLODED_PARTS.diffuser.stagger}
          anchorOffset={[0, 0.06, -lengthM * 0.38]}
        >
          <mesh position={[0, 0.05, 0]} onClick={onSelectWing}>
            <boxGeometry args={[widthM * 0.72, 0.03, lengthM * 0.86]} />
            <CadMaterial partId="aeroWing" edgeThreshold={28} />
          </mesh>
        </ExplodedPart>

        {/* 7. Rear Wing / Spoiler */}
        <ExplodedPart
          partId="rear_wing"
          explodeVector={CAR_EXPLODED_PARTS.rear_wing.vector}
          stagger={CAR_EXPLODED_PARTS.rear_wing.stagger}
          anchorOffset={[0, heightM * (showWing ? 0.92 : 0.68), -lengthM * 0.48]}
        >
          <group
            position={[0, heightM * (showWing ? 0.92 : 0.66), -lengthM * 0.46]}
            rotation={[-wingRad, 0, 0]}
            onClick={onSelectWing}
          >
            <mesh geometry={wheelGeos.rearWing} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            {showWing && (
              <>
                <mesh position={[-widthM * 0.25, -0.14, 0.04]}>
                  <boxGeometry args={[0.03, 0.26, 0.16]} />
                  <CadMaterial partId="aeroWing" edgeThreshold={28} />
                </mesh>
                <mesh position={[widthM * 0.25, -0.14, 0.04]}>
                  <boxGeometry args={[0.03, 0.26, 0.16]} />
                  <CadMaterial partId="aeroWing" edgeThreshold={28} />
                </mesh>
              </>
            )}
          </group>
        </ExplodedPart>

        {/* 8. Transaxle / Transmission Housing */}
        <ExplodedPart
          partId="gearbox"
          explodeVector={CAR_EXPLODED_PARTS.gearbox.vector}
          stagger={CAR_EXPLODED_PARTS.gearbox.stagger}
          anchorOffset={[0, 0.24, engineZ - 0.55]}
        >
          <mesh position={[0, 0.24, engineZ - 0.55]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.13, 0.18, 0.42, 14]} />
            <CadMaterial overrideColor="#64748b" overrideFinish="brushed" edgeThreshold={28} />
          </mesh>
        </ExplodedPart>

        {/* 9. Exhaust System */}
        <ExplodedPart
          partId="exhaust"
          explodeVector={CAR_EXPLODED_PARTS.exhaust.vector}
          stagger={CAR_EXPLODED_PARTS.exhaust.stagger}
          anchorOffset={[0, 0.18, -lengthM * 0.45]}
        >
          <group>
            {[-0.22, 0.22].map((ex) => (
              <mesh key={ex} position={[ex, 0.16, -lengthM * 0.22]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.024, 0.024, lengthM * 0.48, 10]} />
                <CadMaterial
                  overrideColor="#94a3b8"
                  overrideFinish="brushed"
                  emissiveColor="#f97316"
                  emissiveIntensity={exhaustGlow}
                />
              </mesh>
            ))}
          </group>
        </ExplodedPart>

        {/* 10. Full Power Unit Engine */}
        {subject === 'combined' && (
          <ExplodedPart
            partId="engine_bay"
            explodeVector={CAR_EXPLODED_PARTS.engine_bay.vector}
            stagger={CAR_EXPLODED_PARTS.engine_bay.stagger}
            anchorOffset={[0, 0.36, engineZ]}
          >
            <EngineAssembly position={[0, 0.14, engineZ]} scale={0.72} nestedInVehicle />
          </ExplodedPart>
        )}
      </group>

      {/* 11-14. Suspension, Brakes, Forged Rims & Grooved Tires at every wheel station */}
      {wheelCoords.map((wc, idx) => {
        const reg = idx === (spec.isTwoWheeler ? 0 : 1);
        return (
          <group key={`w-${idx}`}>
            {!spec.isTwoWheeler && (
              <ExplodedPart
                partId={reg ? 'suspension' : `susp_${idx}`}
                explodeVector={[wc.side * 0.32, -0.04, 0]}
                stagger={CAR_EXPLODED_PARTS.suspension.stagger}
                anchorOffset={[wc.x * 0.72, wc.y, wc.z]}
              >
                <mesh position={[wc.x * 0.68, wc.y, wc.z]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.016, 0.016, Math.abs(wc.x) * 0.62, 8]} />
                  <CadMaterial overrideColor="#475569" overrideFinish="carbon" edgeThreshold={32} />
                </mesh>
              </ExplodedPart>
            )}
            <group position={[wc.x, wc.y, wc.z]}>
              {mode === 'sketch' && sketchCenterlines && !spec.isTwoWheeler && (
                <TechnicalCenterline
                  start={[-0.2 * wc.side, 0, 0]}
                  end={[1.65 * wc.side, 0, 0]}
                  opacity={0.46}
                />
              )}
              <group
                ref={(el) => {
                  spinRefs.current[idx] = el;
                }}
              >
                <ExplodedPart
                  partId={reg ? 'wheel_tire' : `tire_${idx}`}
                  explodeVector={[CAR_EXPLODED_PARTS.wheel_tire.vector[0] * wc.side, 0, 0]}
                  stagger={CAR_EXPLODED_PARTS.wheel_tire.stagger}
                  anchorOffset={[0, spec.wheelRadiusM, 0]}
                >
                  <mesh geometry={wheelGeos.tire} castShadow receiveShadow>
                    <CadMaterial overrideColor="#12151b" overrideFinish="matte" edgeThreshold={32} />
                  </mesh>
                </ExplodedPart>

                <ExplodedPart
                  partId={reg ? 'wheel_rim' : `rim_${idx}`}
                  explodeVector={[CAR_EXPLODED_PARTS.wheel_rim.vector[0] * wc.side, 0, 0]}
                  stagger={CAR_EXPLODED_PARTS.wheel_rim.stagger}
                  anchorOffset={[0.04 * wc.side, spec.wheelRadiusM * 0.72, 0]}
                >
                  <mesh geometry={wheelGeos.barrel} onClick={onSelectWheels} castShadow>
                    <CadMaterial partId="wheels" edgeThreshold={32} />
                  </mesh>
                </ExplodedPart>

                <ExplodedPart
                  partId={reg ? 'brake_assembly' : `brake_${idx}`}
                  explodeVector={[CAR_EXPLODED_PARTS.brake_assembly.vector[0] * wc.side, 0, 0]}
                  stagger={CAR_EXPLODED_PARTS.brake_assembly.stagger}
                  anchorOffset={[0, spec.wheelRadiusM * 0.56, 0]}
                >
                  <mesh
                    rotation={[0, 0, Math.PI / 2]}
                    position={[wc.side * -0.02, 0, 0]}
                    onClick={onSelectCalipers}
                  >
                    <cylinderGeometry
                      args={[spec.wheelRadiusM * 0.56, spec.wheelRadiusM * 0.56, 0.028, 24]}
                    />
                    <CadMaterial overrideColor="#94a3b8" overrideFinish="brushed" edgeThreshold={32} />
                  </mesh>
                  {mode === 'sketch' && (
                    <TechnicalHatchDisc
                      radius={spec.wheelRadiusM * 0.52}
                      position={[wc.side * -0.002, 0, 0]}
                      rotation={[0, Math.PI / 2, 0.45]}
                      spacing={0.022}
                    />
                  )}
                </ExplodedPart>
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}
