import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Line, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAR_EXPLODED_PARTS } from '../sketch/explodedCatalog';
import { ExplodedMeshAutoSplitter } from '../sketch/ExplodedMeshAutoSplitter';
import { useStudioStore } from '../../store/useStudioStore';
import { CadMaterial, usePartSelectHandler } from '../canvas/DraftingMaterials';
import {
  ExplodedPart,
  TechnicalCenterline,
  TechnicalHatchDisc,
} from '../canvas/TechnicalLineArt';
import { EngineAssembly } from './EngineAssembly';
import { ArchetypeVehicle } from './ArchetypeVehicle';
import { LoadedRealVehicle } from './LoadedRealVehicle';
import {
  buildCurvedEndplateGeometry,
  buildDiffuserStrakeGeometry,
  buildExhaustPipingGeometries,
  buildForgeArcBodyGeometry,
  buildForgeArcCanopyGeometry,
  buildForgedSpokeGeometry,
  buildHaloArchGeometries,
  buildLatheTireGeometry,
  buildNacaWingGeometry,
  buildRimBarrelGeometry,
  buildSwanNeckPylonGeometry,
} from './forgeArcGeometry';

/**
 * ErrorBoundary protecting optional hybrid GLB loading.
 */
class GlbErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/**
 * Optional hand-modeled /public/models/forge-arc.glb loader with Draco support.
 * Binds studio sliders to morph targets or named nodes:
 *   nose_wedge, cabin_rake, fastback_taper, ride_height, wing_angle
 */
function HybridForgeArcGlb() {
  const gltf = useGLTF('/models/forge-arc.glb', true);
  const vehicle = useStudioStore((s) => s.vehicle);

  const mode = useStudioStore((s) => s.mode);
  const cloned = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  useFrame(() => {
    cloned.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        const dict = mesh.morphTargetDictionary;
        if (dict.nose_wedge !== undefined) {
          mesh.morphTargetInfluences[dict.nose_wedge] =
            (vehicle.noseHeight - 0.25) / 0.4;
        }
        if (dict.cabin_rake !== undefined) {
          mesh.morphTargetInfluences[dict.cabin_rake] =
            (vehicle.cabinRake - 0.25) / 0.5;
        }
        if (dict.fastback_taper !== undefined) {
          mesh.morphTargetInfluences[dict.fastback_taper] =
            (vehicle.tailTaper - 0.25) / 0.6;
        }
        if (dict.ride_height !== undefined) {
          mesh.morphTargetInfluences[dict.ride_height] =
            (vehicle.rideHeightMm - 60) / 100;
        }
        if (dict.wing_angle !== undefined) {
          mesh.morphTargetInfluences[dict.wing_angle] =
            vehicle.rearWingAngleDeg / 22;
        }
      }

      if (obj.name === 'wing_angle') {
        obj.rotation.x = -THREE.MathUtils.degToRad(vehicle.rearWingAngleDeg);
      } else if (obj.name === 'ride_height') {
        obj.position.y = vehicle.rideHeightMm * 0.001;
      }
    });
  });

  if (mode === 'sketch') {
    return <ExplodedMeshAutoSplitter root={cloned} />;
  }

  return <primitive object={cloned} />;
}

/**
 * Forged 10-spoke wheel + Lathe tire (with 4 grooves & sidewall rib) + drilled brake disc + caliper.
 * Splits cleanly along ±X in Sketch mode (caliper/rotor -> rim -> tire) along an axle centerline.
 */
function ForgeWheel({
  side,
  isRear,
  registerAnchors,
  tireGeo,
  barrelGeo,
  spokeGeo,
  spinRef,
  steerRef,
}: {
  side: -1 | 1;
  isRear: boolean;
  registerAnchors: boolean;
  tireGeo: THREE.BufferGeometry;
  barrelGeo: THREE.BufferGeometry;
  spokeGeo: THREE.BufferGeometry;
  spinRef: (el: THREE.Group | null) => void;
  steerRef?: (el: THREE.Group | null) => void;
}) {
  const mode = useStudioStore((s) => s.mode);
  const sketchCenterlines = useStudioStore((s) => s.sketchCenterlines);
  const onSelectWheels = usePartSelectHandler('wheels');
  const onSelectCalipers = usePartSelectHandler('calipers');

  const outerOffset = side * (isRear ? 0.145 : 0.115);

  // Merge 10 spokes & 5 pins so edges & occlusion apply to every single spoke cleanly in 1 draw call
  const { mergedSpokesGeo, mergedBoltsGeo } = useMemo(() => {
    const spokeClones: THREE.BufferGeometry[] = [];
    const m = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3(side, 1, 1);
    const euler = new THREE.Euler();

    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const g = spokeGeo.clone();
      pos.set(outerOffset * 0.72, 0, 0);
      euler.set(angle, 0, 0);
      quat.setFromEuler(euler);
      m.compose(pos, quat, scl);
      g.applyMatrix4(m);
      spokeClones.push(g);
    }
    const mergedSpokes = mergeGeometries(spokeClones, false);
    spokeClones.forEach((g) => g.dispose());

    const baseBolt = new THREE.CylinderGeometry(0.006, 0.006, 0.014, 8);
    const boltClones: THREE.BufferGeometry[] = [];
    const unitScl = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const bg = baseBolt.clone();
      pos.set(
        outerOffset * 0.88,
        Math.cos(angle) * 0.038,
        Math.sin(angle) * 0.038
      );
      euler.set(0, 0, Math.PI / 2);
      quat.setFromEuler(euler);
      m.compose(pos, quat, unitScl);
      bg.applyMatrix4(m);
      boltClones.push(bg);
    }
    baseBolt.dispose();
    const mergedBolts = mergeGeometries(boltClones, false);
    boltClones.forEach((g) => g.dispose());

    return { mergedSpokesGeo: mergedSpokes, mergedBoltsGeo: mergedBolts };
  }, [spokeGeo, outerOffset, side]);

  useEffect(() => {
    return () => {
      mergedSpokesGeo.dispose();
      mergedBoltsGeo.dispose();
    };
  }, [mergedSpokesGeo, mergedBoltsGeo]);

  const brakePartId = registerAnchors ? 'brake_assembly' : `brake_assembly_${isRear ? 'r' : 'f'}${side > 0 ? 'r' : 'l'}`;
  const rimPartId = registerAnchors ? 'wheel_rim' : `wheel_rim_${isRear ? 'r' : 'f'}${side > 0 ? 'r' : 'l'}`;
  const tirePartId = registerAnchors ? 'wheel_tire' : `wheel_tire_${isRear ? 'r' : 'f'}${side > 0 ? 'r' : 'l'}`;

  return (
    <group ref={steerRef}>
      {mode === 'sketch' && sketchCenterlines && (
        <TechnicalCenterline
          start={[-0.22 * side, 0, 0]}
          end={[1.75 * side, 0, 0]}
          opacity={0.48}
        />
      )}
      <group ref={spinRef}>
        {/* LatheGeometry Tire with Sidewall Bulge, Shoulder & 4 Circumferential Grooves */}
        <ExplodedPart
          partId={tirePartId}
          explodeVector={[
            CAR_EXPLODED_PARTS.wheel_tire.vector[0] * side,
            0,
            0,
          ]}
          stagger={CAR_EXPLODED_PARTS.wheel_tire.stagger}
          anchorOffset={[0, 0.34, 0]}
        >
          <mesh geometry={tireGeo} castShadow receiveShadow>
            <CadMaterial overrideColor="#12151b" overrideFinish="matte" edgeThreshold={34} />
          </mesh>
        </ExplodedPart>

        {/* Stepped Forged Rim Barrel, 10 Merged Spokes & Center-Lock Hub */}
        <ExplodedPart
          partId={rimPartId}
          explodeVector={[
            CAR_EXPLODED_PARTS.wheel_rim.vector[0] * side,
            0,
            0,
          ]}
          stagger={CAR_EXPLODED_PARTS.wheel_rim.stagger}
          anchorOffset={[0.04 * side, 0.25, 0]}
        >
          <mesh geometry={barrelGeo} onClick={onSelectWheels} castShadow>
            <CadMaterial partId="wheels" edgeThreshold={32} />
          </mesh>
          <mesh geometry={mergedSpokesGeo} onClick={onSelectWheels} castShadow>
            <CadMaterial partId="wheels" edgeThreshold={30} />
          </mesh>
          <mesh
            rotation={[0, 0, Math.PI / 2]}
            position={[outerOffset * 0.85, 0, 0]}
            onClick={onSelectCalipers}
          >
            <cylinderGeometry args={[0.044, 0.052, 0.036, 16]} />
            <CadMaterial partId="calipers" />
          </mesh>
          <mesh geometry={mergedBoltsGeo}>
            <CadMaterial overrideColor="#e2e8f0" overrideFinish="brushed" />
          </mesh>
        </ExplodedPart>

        {/* Drilled / Vented Brake Disc Rotor + Cross Hatch Detail in Sketch */}
        <ExplodedPart
          partId={brakePartId}
          explodeVector={[
            CAR_EXPLODED_PARTS.brake_assembly.vector[0] * side,
            0,
            0,
          ]}
          stagger={CAR_EXPLODED_PARTS.brake_assembly.stagger}
          anchorOffset={[0, 0.21, 0]}
        >
          <mesh
            rotation={[0, 0, Math.PI / 2]}
            position={[side * -0.02, 0, 0]}
          >
            <cylinderGeometry args={[0.195, 0.195, 0.032, 32]} />
            <CadMaterial overrideColor="#94a3b8" overrideFinish="brushed" edgeThreshold={34} />
          </mesh>
          {mode === 'sketch' && (
            <TechnicalHatchDisc
              radius={0.185}
              position={[side * -0.002, 0, 0]}
              rotation={[0, Math.PI / 2, 0.45]}
              spacing={0.024}
            />
          )}
        </ExplodedPart>
      </group>

      {/* Non-rotating Multi-Piston Brake Caliper */}
      <ExplodedPart
        partId={brakePartId}
        explodeVector={[
          CAR_EXPLODED_PARTS.brake_assembly.vector[0] * side,
          0.08,
          0,
        ]}
        stagger={CAR_EXPLODED_PARTS.brake_assembly.stagger}
      >
        <mesh
          position={[side * -0.01, 0.055, -0.145]}
          rotation={[0.25, 0, 0]}
          onClick={onSelectCalipers}
        >
          <boxGeometry args={[0.078, 0.155, 0.095]} />
          <CadMaterial partId="calipers" />
        </mesh>
      </ExplodedPart>
    </group>
  );
}

/**
 * Double wishbone A-arms + angled pushrod strut connecting monocoque hardpoints to wheel upright.
 */
function SuspensionCorner({
  side,
  zAxle,
  registerAnchor,
}: {
  side: -1 | 1;
  zAxle: number;
  registerAnchor: boolean;
}) {
  const struts = useMemo(() => {
    const innerX = side * 0.36;
    const outerX = side * 0.72;
    const makeLink = (p1: THREE.Vector3, p2: THREE.Vector3, radius = 0.013) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p1, p2]), 4, radius, 8, false);

    return [
      // Upper wishbone A-arm
      makeLink(new THREE.Vector3(innerX, 0.37, zAxle + 0.17), new THREE.Vector3(outerX, 0.39, zAxle)),
      makeLink(new THREE.Vector3(innerX, 0.37, zAxle - 0.17), new THREE.Vector3(outerX, 0.39, zAxle)),
      // Lower wishbone A-arm
      makeLink(new THREE.Vector3(innerX, 0.21, zAxle + 0.20), new THREE.Vector3(outerX, 0.23, zAxle)),
      makeLink(new THREE.Vector3(innerX, 0.21, zAxle - 0.20), new THREE.Vector3(outerX, 0.23, zAxle)),
      // Angled pushrod to inboard rocker
      makeLink(new THREE.Vector3(outerX, 0.24, zAxle), new THREE.Vector3(side * 0.34, 0.44, zAxle), 0.015),
    ];
  }, [side, zAxle]);

  useEffect(() => {
    return () => struts.forEach((g) => g.dispose());
  }, [struts]);

  return (
    <ExplodedPart
      partId={registerAnchor ? 'suspension' : `suspension_${zAxle > 0 ? 'f' : 'r'}${side > 0 ? 'r' : 'l'}`}
      explodeVector={[side * 0.34, -0.05, 0]}
      stagger={CAR_EXPLODED_PARTS.suspension.stagger}
      anchorOffset={[side * 0.56, 0.32, zAxle]}
    >
      <group>
        {struts.map((geo, i) => (
          <mesh key={i} geometry={geo}>
            <CadMaterial overrideColor="#475569" overrideFinish="carbon" edgeThreshold={34} />
          </mesh>
        ))}
      </group>
    </ExplodedPart>
  );
}

/**
 * Sketch Mode 3D Dimension Lines with Arrowheads (Wheelbase 3.20m, Track 1.95m, Height, Wing Span 1.90m).
 */
function SketchDimensionLines({
  heightM,
}: {
  heightM: number;
}) {
  const ink = '#2C2825';
  const mutedInk = '#5C5650';
  const arrowLine = (
    a: [number, number, number],
    b: [number, number, number],
    tickA: [number, number, number][],
    tickB: [number, number, number][]
  ) => (
    <>
      <Line points={[a, b]} color={ink} lineWidth={1.15} />
      <Line points={tickA} color={ink} lineWidth={1.15} />
      <Line points={tickB} color={ink} lineWidth={1.15} />
    </>
  );

  return (
    <group name="SketchDimensions">
      {/* Wheelbase 3.20 m along side */}
      {arrowLine(
        [1.24, 0.03, 1.60],
        [1.24, 0.03, -1.60],
        [
          [1.18, 0.03, 1.50],
          [1.24, 0.03, 1.60],
          [1.30, 0.03, 1.50],
        ],
        [
          [1.18, 0.03, -1.50],
          [1.24, 0.03, -1.60],
          [1.30, 0.03, -1.50],
        ]
      )}
      <Line points={[[0.95, 0.03, 1.60], [1.28, 0.03, 1.60]]} color={mutedInk} lineWidth={0.75} dashed dashSize={0.06} gapSize={0.04} />
      <Line points={[[0.95, 0.03, -1.60], [1.28, 0.03, -1.60]]} color={mutedInk} lineWidth={0.75} dashed dashSize={0.06} gapSize={0.04} />

      {/* Overall Track Width 1.95 m */}
      {arrowLine(
        [-0.975, 0.03, 2.58],
        [0.975, 0.03, 2.58],
        [
          [-0.88, 0.03, 2.53],
          [-0.975, 0.03, 2.58],
          [-0.88, 0.03, 2.63],
        ],
        [
          [0.88, 0.03, 2.53],
          [0.975, 0.03, 2.58],
          [0.88, 0.03, 2.63],
        ]
      )}

      {/* Rear Wing Span 1.90 m */}
      {arrowLine(
        [-0.95, 0.03, -2.35],
        [0.95, 0.03, -2.35],
        [
          [-0.85, 0.03, -2.30],
          [-0.95, 0.03, -2.35],
          [-0.85, 0.03, -2.40],
        ],
        [
          [0.85, 0.03, -2.30],
          [0.95, 0.03, -2.35],
          [0.85, 0.03, -2.40],
        ]
      )}

      {/* Overall Height cleanly behind the rear wing */}
      {arrowLine(
        [0, 0.01, -2.56],
        [0, heightM, -2.56],
        [
          [0, 0.09, -2.51],
          [0, 0.01, -2.56],
          [0, 0.09, -2.61],
        ],
        [
          [0, heightM - 0.08, -2.51],
          [0, heightM, -2.56],
          [0, heightM - 0.08, -2.61],
        ]
      )}
    </group>
  );
}

function ProceduralForgeArc() {
  const vehicle = useStudioStore((s) => s.vehicle);
  const mode = useStudioStore((s) => s.mode);
  const subject = useStudioStore((s) => s.subject);
  const showXray = useStudioStore((s) => s.showXray);
  const showDimensions = useStudioStore((s) => s.showDimensions);
  const simRunning = useStudioStore((s) => s.simRunning);
  const powerHp = useStudioStore((s) => s.telemetry.powerHp);

  const onSelectBody = usePartSelectHandler('body');
  const onSelectWing = usePartSelectHandler('aeroWing');
  const onSelectEngine = usePartSelectHandler('engineBlock');

  const spinRefs = useRef<(THREE.Group | null)[]>([]);
  const frontSteerRefs = useRef<(THREE.Group | null)[]>([]);
  const chassisGroupRef = useRef<THREE.Group>(null);

  const rideHeightM = vehicle.rideHeightMm * 0.001;

  // Parametric spline-lofted body & canopy (disposed on rebuild)
  const { bodyGeometry, canopyGeometry, haloGeos } = useMemo(() => {
    return {
      bodyGeometry: buildForgeArcBodyGeometry(
        vehicle.noseHeight,
        vehicle.cabinRake,
        vehicle.tailTaper
      ),
      canopyGeometry: buildForgeArcCanopyGeometry(
        vehicle.noseHeight,
        vehicle.cabinRake,
        vehicle.tailTaper
      ),
      haloGeos: buildHaloArchGeometries(vehicle.cabinRake),
    };
  }, [vehicle.noseHeight, vehicle.cabinRake, vehicle.tailTaper]);

  useEffect(() => {
    return () => {
      bodyGeometry.dispose();
      canopyGeometry.dispose();
      haloGeos.centerPillar.dispose();
      haloGeos.leftStrut.dispose();
      haloGeos.rightStrut.dispose();
    };
  }, [bodyGeometry, canopyGeometry, haloGeos]);

  // Static sculpted aero, wheel, brake & exhaust geometries (created once and disposed on unmount)
  const staticGeos = useMemo(() => {
    const frontWingMain = buildNacaWingGeometry({
      span: 1.94,
      chord: 0.34,
      camber: 0.075,
      thickness: 0.12,
      twistDeg: 4,
      taperRatio: 0.82,
      tipCurlY: 0.075,
    });
    const frontWingFlap = buildNacaWingGeometry({
      span: 1.88,
      chord: 0.19,
      camber: 0.08,
      thickness: 0.11,
      twistDeg: 5,
      taperRatio: 0.80,
      tipCurlY: 0.065,
    });
    const frontEndplate = buildCurvedEndplateGeometry(0.46, 0.20, 0.015);

    const rearWingMain = buildNacaWingGeometry({
      span: 1.88,
      chord: 0.30,
      camber: 0.08,
      thickness: 0.13,
      twistDeg: 2.5,
      taperRatio: 0.88,
    });
    const rearWingFlap = buildNacaWingGeometry({
      span: 1.88,
      chord: 0.20,
      camber: 0.09,
      thickness: 0.12,
      twistDeg: 3,
      taperRatio: 0.88,
    });
    const rearEndplate = buildCurvedEndplateGeometry(0.56, 0.33, 0.018);
    const swanNeckPylon = buildSwanNeckPylonGeometry();
    const diffuserStrake = buildDiffuserStrakeGeometry();

    const frontTire = buildLatheTireGeometry(0.28, 0.34, 0.24);
    const rearTire = buildLatheTireGeometry(0.35, 0.34, 0.24);
    const frontBarrel = buildRimBarrelGeometry(0.28, 0.242);
    const rearBarrel = buildRimBarrelGeometry(0.35, 0.242);
    const spoke = buildForgedSpokeGeometry(0.232);
    const exhaustPipes = buildExhaustPipingGeometries();

    // Continuous front & rear wrap-around LED blade tubes
    const frontLightBar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.78, 0.26 + vehicle.noseHeight * 0.12, 1.98),
        new THREE.Vector3(-0.42, 0.22 + vehicle.noseHeight * 0.12, 2.34),
        new THREE.Vector3(0, 0.17 + vehicle.noseHeight * 0.10, 2.28),
        new THREE.Vector3(0.42, 0.22 + vehicle.noseHeight * 0.12, 2.34),
        new THREE.Vector3(0.78, 0.26 + vehicle.noseHeight * 0.12, 1.98),
      ]),
      28,
      0.014,
      8,
      false
    );

    const rearLightBar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.76, 0.42, -2.14),
        new THREE.Vector3(-0.38, 0.46, -2.31),
        new THREE.Vector3(0, 0.47, -2.33),
        new THREE.Vector3(0.38, 0.46, -2.31),
        new THREE.Vector3(0.76, 0.42, -2.14),
      ]),
      24,
      0.015,
      8,
      false
    );

    return {
      frontWingMain,
      frontWingFlap,
      frontEndplate,
      rearWingMain,
      rearWingFlap,
      rearEndplate,
      swanNeckPylon,
      diffuserStrake,
      frontTire,
      rearTire,
      frontBarrel,
      rearBarrel,
      spoke,
      exhaustPipes,
      frontLightBar,
      rearLightBar,
    };
  }, [vehicle.noseHeight]);

  useEffect(() => {
    return () => {
      staticGeos.frontWingMain.dispose();
      staticGeos.frontWingFlap.dispose();
      staticGeos.frontEndplate.dispose();
      staticGeos.rearWingMain.dispose();
      staticGeos.rearWingFlap.dispose();
      staticGeos.rearEndplate.dispose();
      staticGeos.swanNeckPylon.dispose();
      staticGeos.diffuserStrake.dispose();
      staticGeos.frontTire.dispose();
      staticGeos.rearTire.dispose();
      staticGeos.frontBarrel.dispose();
      staticGeos.rearBarrel.dispose();
      staticGeos.spoke.dispose();
      staticGeos.exhaustPipes.forEach((g) => g.dispose());
      staticGeos.frontLightBar.dispose();
      staticGeos.rearLightBar.dispose();
    };
  }, [staticGeos]);

  useFrame((state, delta) => {
    const telemetry = useStudioStore.getState().telemetry;
    const speedMs = telemetry.speedKmh / 3.6;

    // Spin all 4 wheels smoothly from true linear vehicle velocity (diameter 0.68m -> r = 0.34m)
    if (simRunning && mode === 'windtunnel') {
      const angularVel = speedMs / 0.34;
      spinRefs.current.forEach((w) => {
        if (w) w.rotation.x += angularVel * delta;
      });
    }

    // Subtle speed-sensitive steering weave on front wheels in windtunnel
    const steerAngle =
      mode === 'windtunnel' && simRunning
        ? Math.sin(state.clock.elapsedTime * 1.4) * 0.045 * Math.max(0.15, 1 - telemetry.speedKmh / 350)
        : 0;
    frontSteerRefs.current.forEach((s) => {
      if (s) s.rotation.y = steerAngle;
    });

    // Dynamic chassis heave (downforce) + pitch (squat under accelMs2, dive under decel)
    if (chassisGroupRef.current) {
      const downforceSquat =
        mode === 'windtunnel'
          ? Math.min(0.032, (telemetry.downforceN / 6000) * 0.032)
          : 0;
      const targetPitch =
        mode === 'windtunnel'
          ? THREE.MathUtils.clamp(-telemetry.accelMs2 * 0.0022, -0.025, 0.025)
          : 0;
      chassisGroupRef.current.position.y = THREE.MathUtils.lerp(
        chassisGroupRef.current.position.y,
        rideHeightM - downforceSquat,
        0.16
      );
      chassisGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        chassisGroupRef.current.rotation.x,
        targetPitch,
        0.14
      );
    }
  });

  const isXrayBody = showXray && subject === 'combined';
  const bodyAlpha = isXrayBody ? 0.24 : 1.0;

  // 3.20m wheelbase (z = +1.60 front, -1.60 rear), 1.95m overall width
  const wheelCoords: { x: number; y: number; z: number; side: -1 | 1; isRear: boolean }[] = [
    { x: -0.835, y: 0.34, z: 1.60, side: -1, isRear: false },
    { x: 0.835, y: 0.34, z: 1.60, side: 1, isRear: false },
    { x: -0.80, y: 0.34, z: -1.60, side: -1, isRear: true },
    { x: 0.80, y: 0.34, z: -1.60, side: 1, isRear: true },
  ];

  const wingRad = THREE.MathUtils.degToRad(vehicle.rearWingAngleDeg);
  const rearDeckY = 0.50 - (vehicle.tailTaper - 0.25) * 0.14;
  const totalHeightM = 0.90 + vehicle.cabinRake * 0.18 + rideHeightM;
  const exhaustGlow = mode === 'windtunnel' ? Math.min(2.2, powerHp / 360) : 0;

  return (
    <group name="ForgeArcRoot">
      {/* Sprung Monocoque & Sculpted Aero Shell */}
      <group ref={chassisGroupRef} position={[0, rideHeightM, 0]}>
        {/* Main 48-Station Lofted Carbon Monocoque */}
        <ExplodedPart
          partId="monocoque"
          explodeVector={CAR_EXPLODED_PARTS.monocoque.vector}
          stagger={CAR_EXPLODED_PARTS.monocoque.stagger}
          anchorOffset={[0, 0.52, 0.15]}
        >
          <mesh
            geometry={bodyGeometry}
            onClick={onSelectBody}
            castShadow
            receiveShadow
          >
            <CadMaterial
              partId="body"
              xrayAlpha={bodyAlpha}
              edgeThreshold={26}
              cfdVertexColors
            />
          </mesh>

          {/* Transparent Engine Bay Cover Window */}
          <mesh position={[0, 0.63, -0.78]} rotation={[-0.08, 0, 0]} onClick={onSelectEngine}>
            <boxGeometry args={[0.56, 0.02, 0.78]} />
            <CadMaterial
              glass={mode !== 'sketch'}
              xrayAlpha={mode === 'sketch' ? 0.35 : undefined}
              edgeThreshold={28}
            />
          </mesh>
        </ExplodedPart>

        {/* Refractive Glass Teardrop Canopy + Split Y-Halo */}
        <ExplodedPart
          partId="canopy"
          explodeVector={CAR_EXPLODED_PARTS.canopy.vector}
          stagger={CAR_EXPLODED_PARTS.canopy.stagger}
          anchorOffset={[0, 0.86, -0.15]}
        >
          <mesh geometry={canopyGeometry} castShadow>
            <CadMaterial
              glass={mode !== 'sketch'}
              xrayAlpha={isXrayBody ? 0.18 : undefined}
              edgeThreshold={24}
              cfdVertexColors
            />
          </mesh>
          <group>
            <mesh geometry={haloGeos.centerPillar} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={30} />
            </mesh>
            <mesh geometry={haloGeos.leftStrut} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={30} />
            </mesh>
            <mesh geometry={haloGeos.rightStrut} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={30} />
            </mesh>
          </group>
        </ExplodedPart>

        {/* Driver Safety Cell, Bucket Seat & Helmet */}
        <ExplodedPart
          partId="cockpit"
          explodeVector={CAR_EXPLODED_PARTS.cockpit.vector}
          stagger={CAR_EXPLODED_PARTS.cockpit.stagger}
          anchorOffset={[0, 0.68, -0.15]}
        >
          <group position={[0, 0.56, -0.18]}>
            <mesh position={[0, -0.02, -0.10]} rotation={[-0.38, 0, 0]}>
              <boxGeometry args={[0.38, 0.36, 0.08]} />
              <CadMaterial overrideColor="#1e293b" overrideFinish="matte" edgeThreshold={28} />
            </mesh>
            <mesh position={[0, 0.16, -0.18]}>
              <boxGeometry args={[0.20, 0.12, 0.09]} />
              <CadMaterial overrideColor="#0f172a" overrideFinish="carbon" edgeThreshold={28} />
            </mesh>
            <mesh position={[0, 0.17, -0.04]}>
              <sphereGeometry args={[0.115, 20, 16]} />
              <CadMaterial overrideColor="#f8fafc" overrideFinish="gloss" edgeThreshold={32} />
            </mesh>
            <mesh position={[0, 0.18, 0.04]} rotation={[0.12, 0, 0]}>
              <cylinderGeometry args={[0.105, 0.105, 0.055, 16, 1, false, -0.9, 1.8]} />
              <CadMaterial overrideColor="#0284c7" overrideFinish="gloss" edgeThreshold={32} />
            </mesh>
          </group>
        </ExplodedPart>

        {/* Continuous Wrap-Around Front & Rear Light Blades */}
        <ExplodedPart
          partId="nose_blade"
          explodeVector={CAR_EXPLODED_PARTS.nose_blade.vector}
          stagger={CAR_EXPLODED_PARTS.nose_blade.stagger}
          anchorOffset={[0, 0.25, 2.24]}
        >
          <mesh geometry={staticGeos.frontLightBar}>
            <CadMaterial
              overrideColor="#e0f2fe"
              overrideFinish="gloss"
              emissiveColor="#38bdf8"
              emissiveIntensity={mode === 'sketch' ? 0 : 2.6}
            />
          </mesh>
        </ExplodedPart>

        <ExplodedPart
          partId="monocoque"
          explodeVector={CAR_EXPLODED_PARTS.monocoque.vector}
          stagger={CAR_EXPLODED_PARTS.monocoque.stagger}
        >
          <mesh geometry={staticGeos.rearLightBar}>
            <CadMaterial
              overrideColor="#fecdd3"
              overrideFinish="gloss"
              emissiveColor="#f97316"
              emissiveIntensity={mode === 'sketch' ? 0 : 2.8}
            />
          </mesh>
        </ExplodedPart>

        {/* Multi-Element NACA Front Wing with Rolled-Up Tips & Cutout Endplates */}
        <ExplodedPart
          partId="front_wing"
          explodeVector={CAR_EXPLODED_PARTS.front_wing.vector}
          stagger={CAR_EXPLODED_PARTS.front_wing.stagger}
          anchorOffset={[0, 0.12, 2.28]}
        >
          <group position={[0, 0.075, 2.28]} onClick={onSelectWing}>
            <mesh geometry={staticGeos.frontWingMain} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            <mesh geometry={staticGeos.frontWingFlap} position={[0, 0.048, -0.18]} rotation={[0.14, 0, 0]} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            <mesh geometry={staticGeos.frontEndplate} position={[-0.97, 0.08, -0.06]}>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            <mesh geometry={staticGeos.frontEndplate} position={[0.97, 0.08, -0.06]}>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
          </group>
        </ExplodedPart>

        {/* Underfloor Venturi Plank & Curved Diffuser Strakes */}
        <ExplodedPart
          partId="diffuser"
          explodeVector={CAR_EXPLODED_PARTS.diffuser.vector}
          stagger={CAR_EXPLODED_PARTS.diffuser.stagger}
          anchorOffset={[0, 0.08, -2.05]}
        >
          <group position={[0, 0.08, -0.15]} onClick={onSelectWing}>
            <mesh position={[0, -0.02, -0.1]}>
              <boxGeometry args={[1.38, 0.025, 3.3]} />
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            <group position={[0, 0.03, -1.93]}>
              {[-0.58, -0.32, 0.32, 0.58].map((sx) => (
                <mesh key={sx} geometry={staticGeos.diffuserStrake} position={[sx, 0, 0]}>
                  <CadMaterial partId="aeroWing" edgeThreshold={28} />
                </mesh>
              ))}
            </group>
          </group>
        </ExplodedPart>

        {/* Central Swan-Neck Dual-Element NACA Rear Wing & Cutout Endplates */}
        <ExplodedPart
          partId="rear_wing"
          explodeVector={CAR_EXPLODED_PARTS.rear_wing.vector}
          stagger={CAR_EXPLODED_PARTS.rear_wing.stagger}
          anchorOffset={[0, rearDeckY + 0.42, -2.10]}
        >
          <group position={[0, rearDeckY + 0.02, -1.96]} onClick={onSelectWing}>
            <mesh geometry={staticGeos.swanNeckPylon} position={[0, -0.04, 0.22]} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            <mesh geometry={staticGeos.rearWingMain} position={[0, 0.40, -0.14]} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            <group position={[0, 0.45, -0.28]} rotation={[-wingRad, 0, 0]}>
              <mesh geometry={staticGeos.rearWingFlap} position={[0, 0.01, -0.08]} castShadow>
                <CadMaterial partId="aeroWing" edgeThreshold={28} />
              </mesh>
            </group>
            <mesh geometry={staticGeos.rearEndplate} position={[-0.95, 0.39, -0.18]}>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
            <mesh geometry={staticGeos.rearEndplate} position={[0.95, 0.39, -0.18]}>
              <CadMaterial partId="aeroWing" edgeThreshold={28} />
            </mesh>
          </group>
        </ExplodedPart>

        {/* 7-Speed Sequential Transaxle Gearbox Housing */}
        <ExplodedPart
          partId="gearbox"
          explodeVector={CAR_EXPLODED_PARTS.gearbox.vector}
          stagger={CAR_EXPLODED_PARTS.gearbox.stagger}
          anchorOffset={[0, 0.27, -1.52]}
        >
          <group position={[0, 0.27, -1.48]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.145, 0.195, 0.44, 14]} />
              <CadMaterial overrideColor="#64748b" overrideFinish="brushed" edgeThreshold={28} />
            </mesh>
            {/* Ribbed Differential Carrier */}
            <mesh position={[0, -0.01, -0.12]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.12, 0.12, 0.48, 12]} />
              <CadMaterial overrideColor="#475569" overrideFinish="brushed" edgeThreshold={28} />
            </mesh>
          </group>
        </ExplodedPart>

        {/* Curved Mid-Engine to Tail Titanium Exhaust Runners */}
        <ExplodedPart
          partId="exhaust"
          explodeVector={CAR_EXPLODED_PARTS.exhaust.vector}
          stagger={CAR_EXPLODED_PARTS.exhaust.stagger}
          anchorOffset={[0, 0.44, -2.05]}
        >
          <group>
            {staticGeos.exhaustPipes.map((pipeGeo, idx) => (
              <mesh key={idx} geometry={pipeGeo}>
                <CadMaterial
                  overrideColor="#94a3b8"
                  overrideFinish="brushed"
                  emissiveColor="#f97316"
                  emissiveIntensity={exhaustGlow}
                  edgeThreshold={32}
                />
              </mesh>
            ))}
          </group>
        </ExplodedPart>

        {/* Mid-Rear Power Unit Sized Inside Engine Bay */}
        {subject === 'combined' && (
          <ExplodedPart
            partId="engine_bay"
            explodeVector={CAR_EXPLODED_PARTS.engine_bay.vector}
            stagger={CAR_EXPLODED_PARTS.engine_bay.stagger}
            anchorOffset={[0, 0.42, -0.78]}
          >
            <EngineAssembly position={[0, 0.14, -0.78]} scale={0.78} nestedInVehicle />
          </ExplodedPart>
        )}
      </group>

      {/* Double Wishbones & Pushrod Suspension + Telescoping Wheels at all 4 Corners */}
      {wheelCoords.map((wc, idx) => (
        <group key={`susp-${idx}`}>
          <SuspensionCorner
            side={wc.side}
            zAxle={wc.z}
            registerAnchor={idx === 1}
          />
          <group position={[wc.x, wc.y, wc.z]}>
            <ForgeWheel
              side={wc.side}
              isRear={wc.isRear}
              registerAnchors={idx === 1}
              tireGeo={wc.isRear ? staticGeos.rearTire : staticGeos.frontTire}
              barrelGeo={wc.isRear ? staticGeos.rearBarrel : staticGeos.frontBarrel}
              spokeGeo={staticGeos.spoke}
              spinRef={(el) => {
                spinRefs.current[idx] = el;
              }}
              steerRef={
                !wc.isRear
                  ? (el) => {
                      frontSteerRefs.current[idx] = el;
                    }
                  : undefined
              }
            />
          </group>
        </group>
      ))}

      {/* Clean Sketch Mode Dimension Lines */}
      {mode === 'sketch' && showDimensions && (
        <SketchDimensionLines heightM={totalHeightM} />
      )}
    </group>
  );
}

/**
 * Hybrid Vehicle Component:
 * 1) Bundled CC0/MIT or uploaded custom GLB model when `vehicle.customModelUrl` is set.
 * 2) Parametric Multi-Archetype Vehicle Generator for non-hypercar catalog classes (sedan, muscle, pickup, SUV, open-wheel, etc.).
 * 3) Optional hand-modeled /models/forge-arc.glb (Draco) or procedural FORGE ARC hypercar.
 */
export function AeroVehicle() {
  const customModelUrl = useStudioStore((s) => s.vehicle.customModelUrl);
  const archetype = useStudioStore((s) => s.vehicle.archetype);
  const [hasCustomGlb, setHasCustomGlb] = useState(false);

  useEffect(() => {
    let active = true;
    // Safely probe with a tiny byte-range GET only when user opts in or file is present
    fetch('/models/forge-arc.glb', { method: 'GET', headers: { Range: 'bytes=0-3' } })
      .then((res) => {
        const ct = res.headers.get('content-type') ?? '';
        if (
          active &&
          res.ok &&
          !ct.includes('text/html') &&
          (ct.includes('model') || ct.includes('octet-stream'))
        ) {
          setHasCustomGlb(true);
        }
      })
      .catch(() => {
        // Silently fall back to procedural FORGE ARC
      });
    return () => {
      active = false;
    };
  }, []);

  if (customModelUrl) {
    return (
      <GlbErrorBoundary fallback={<ArchetypeVehicle />}>
        <LoadedRealVehicle modelUrl={customModelUrl} />
      </GlbErrorBoundary>
    );
  }

  if (archetype && archetype !== 'hypercar') {
    return <ArchetypeVehicle />;
  }

  if (hasCustomGlb) {
    return (
      <GlbErrorBoundary fallback={<ProceduralForgeArc />}>
        <HybridForgeArcGlb />
      </GlbErrorBoundary>
    );
  }

  return <ProceduralForgeArc />;
}
