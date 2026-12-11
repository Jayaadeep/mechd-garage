import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Line, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStudioStore } from '../../store/useStudioStore';
import { CadMaterial, usePartSelectHandler } from '../canvas/DraftingMaterials';
import { EngineAssembly } from './EngineAssembly';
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

  return <primitive object={cloned} />;
}

/**
 * Forged 10-spoke wheel + Lathe tire (with 4 grooves & sidewall rib) + drilled brake disc + caliper.
 */
function ForgeWheel({
  side,
  isRear,
  tireGeo,
  barrelGeo,
  spokeGeo,
  spinRef,
  steerRef,
}: {
  side: -1 | 1;
  isRear: boolean;
  tireGeo: THREE.BufferGeometry;
  barrelGeo: THREE.BufferGeometry;
  spokeGeo: THREE.BufferGeometry;
  spinRef: (el: THREE.Group | null) => void;
  steerRef?: (el: THREE.Group | null) => void;
}) {
  const onSelectWheels = usePartSelectHandler('wheels');
  const onSelectCalipers = usePartSelectHandler('calipers');
  const spokesMeshRef = useRef<THREE.InstancedMesh>(null);
  const boltsMeshRef = useRef<THREE.InstancedMesh>(null);

  const outerOffset = side * (isRear ? 0.145 : 0.115);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (spokesMeshRef.current) {
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        dummy.position.set(outerOffset * 0.72, 0, 0);
        dummy.rotation.set(angle, 0, 0);
        dummy.scale.set(side, 1, 1);
        dummy.updateMatrix();
        spokesMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      spokesMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (boltsMeshRef.current) {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        dummy.position.set(
          outerOffset * 0.88,
          Math.cos(angle) * 0.038,
          Math.sin(angle) * 0.038
        );
        dummy.rotation.set(0, 0, Math.PI / 2);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        boltsMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      boltsMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [outerOffset, side]);

  return (
    <group ref={steerRef}>
      <group ref={spinRef}>
        {/* LatheGeometry Tire with Sidewall Bulge, Shoulder & 4 Circumferential Grooves */}
        <mesh geometry={tireGeo} castShadow receiveShadow>
          <CadMaterial overrideColor="#12151b" overrideFinish="matte" edgeThreshold={38} />
        </mesh>

        {/* Stepped Forged Rim Barrel & Lip */}
        <mesh geometry={barrelGeo} onClick={onSelectWheels} castShadow>
          <CadMaterial partId="wheels" edgeThreshold={35} />
        </mesh>

        {/* 10 Instanced Forged Tapered/Twisted Spokes */}
        <instancedMesh
          ref={spokesMeshRef}
          args={[spokeGeo, undefined, 10]}
          onClick={onSelectWheels}
          castShadow
        >
          <CadMaterial partId="wheels" edgeThreshold={35} />
        </instancedMesh>

        {/* Center-Lock Hub & Anodized Nut + 5 Instanced Retention Pins */}
        <mesh
          rotation={[0, 0, Math.PI / 2]}
          position={[outerOffset * 0.85, 0, 0]}
          onClick={onSelectCalipers}
        >
          <cylinderGeometry args={[0.044, 0.052, 0.036, 16]} />
          <CadMaterial partId="calipers" />
        </mesh>
        <instancedMesh ref={boltsMeshRef} args={[undefined, undefined, 5]}>
          <cylinderGeometry args={[0.006, 0.006, 0.014, 8]} />
          <CadMaterial overrideColor="#e2e8f0" overrideFinish="brushed" />
        </instancedMesh>

        {/* Drilled / Vented Brake Disc Rotor */}
        <mesh
          rotation={[0, 0, Math.PI / 2]}
          position={[side * -0.02, 0, 0]}
        >
          <cylinderGeometry args={[0.195, 0.195, 0.032, 32]} />
          <CadMaterial overrideColor="#94a3b8" overrideFinish="brushed" edgeThreshold={38} />
        </mesh>
      </group>

      {/* Non-rotating Multi-Piston Brake Caliper */}
      <mesh
        position={[side * -0.01, 0.055, -0.145]}
        rotation={[0.25, 0, 0]}
        onClick={onSelectCalipers}
      >
        <boxGeometry args={[0.078, 0.155, 0.095]} />
        <CadMaterial partId="calipers" />
      </mesh>
    </group>
  );
}

/**
 * Double wishbone A-arms + angled pushrod strut connecting monocoque hardpoints to wheel upright.
 */
function SuspensionCorner({
  side,
  zAxle,
}: {
  side: -1 | 1;
  zAxle: number;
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
    <group>
      {struts.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <CadMaterial overrideColor="#475569" overrideFinish="carbon" edgeThreshold={38} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Sketch Mode 3D Dimension Lines with Arrowheads (Wheelbase 3.20m, Track 1.95m, Height, Wing Span).
 */
function SketchDimensionLines({
  heightM,
  showHiddenLines,
  bodyGeo,
}: {
  heightM: number;
  showHiddenLines: boolean;
  bodyGeo: THREE.BufferGeometry;
}) {
  const arrowLine = (
    a: [number, number, number],
    b: [number, number, number],
    tickA: [number, number, number][],
    tickB: [number, number, number][]
  ) => (
    <>
      <Line points={[a, b]} color="#0f172a" lineWidth={1.25} />
      <Line points={tickA} color="#0f172a" lineWidth={1.25} />
      <Line points={tickB} color="#0f172a" lineWidth={1.25} />
    </>
  );

  return (
    <group>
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
      <Line points={[[0.95, 0.03, 1.60], [1.28, 0.03, 1.60]]} color="#64748b" lineWidth={0.8} dashed dashSize={0.06} gapSize={0.04} />
      <Line points={[[0.95, 0.03, -1.60], [1.28, 0.03, -1.60]]} color="#64748b" lineWidth={0.8} dashed dashSize={0.06} gapSize={0.04} />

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

      {/* Overall Height cleanly behind the rear wing (never crosses canopy in Side view) */}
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

      {/* Optional Dashed Hidden-Line Mesh Overlay */}
      {showHiddenLines && (
        <mesh geometry={bodyGeo} position={[0, 0.08, 0]}>
          <meshBasicMaterial
            color="#334155"
            wireframe
            transparent
            opacity={0.14}
            depthTest={false}
          />
        </mesh>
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
  const showHiddenLines = useStudioStore((s) => s.showHiddenLines);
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

  const isXrayBody = (mode === 'sketch' || showXray) && subject === 'combined';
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
        {/* Main 48-Station Lofted Fuselage */}
        <mesh
          geometry={bodyGeometry}
          onClick={onSelectBody}
          castShadow
          receiveShadow
        >
          <CadMaterial
            partId="body"
            xrayAlpha={bodyAlpha}
            edgeThreshold={24}
            cfdVertexColors
          />
        </mesh>

        {/* Crisp Dark Ink Outer Silhouette Contour in Sketch Mode (only when body is opaque) */}
        {mode === 'sketch' && !isXrayBody && (
          <mesh geometry={bodyGeometry} scale={[1.007, 1.007, 1.004]}>
            <meshBasicMaterial color="#0f172a" side={THREE.BackSide} />
          </mesh>
        )}

        {/* Transparent Engine Bay Cover Window (reveals engine inside) */}
        <mesh position={[0, 0.63, -0.78]} rotation={[-0.08, 0, 0]} onClick={onSelectEngine}>
          <boxGeometry args={[0.56, 0.02, 0.78]} />
          <CadMaterial
            glass={mode !== 'sketch'}
            xrayAlpha={mode === 'sketch' ? 0.15 : undefined}
            edgeThreshold={30}
          />
        </mesh>

        {/* Refractive Glass Teardrop Canopy */}
        <mesh geometry={canopyGeometry} castShadow>
          <CadMaterial
            glass={mode !== 'sketch'}
            xrayAlpha={isXrayBody ? 0.18 : undefined}
            edgeThreshold={20}
            cfdVertexColors
          />
        </mesh>
        {mode === 'sketch' && !isXrayBody && (
          <mesh geometry={canopyGeometry} scale={[1.008, 1.008, 1.005]}>
            <meshBasicMaterial color="#0f172a" side={THREE.BackSide} />
          </mesh>
        )}

        {/* Original Split Y-Halo Arch */}
        <group>
          <mesh geometry={haloGeos.centerPillar} castShadow>
            <CadMaterial partId="aeroWing" edgeThreshold={32} />
          </mesh>
          <mesh geometry={haloGeos.leftStrut} castShadow>
            <CadMaterial partId="aeroWing" edgeThreshold={32} />
          </mesh>
          <mesh geometry={haloGeos.rightStrut} castShadow>
            <CadMaterial partId="aeroWing" edgeThreshold={32} />
          </mesh>
        </group>

        {/* Visible Cockpit Driver Helmet Silhouette, Headrest & Bucket Seat */}
        <group position={[0, 0.56, -0.18]}>
          {/* Bucket Seat Back & Cushion */}
          <mesh position={[0, -0.02, -0.10]} rotation={[-0.38, 0, 0]}>
            <boxGeometry args={[0.38, 0.36, 0.08]} />
            <CadMaterial overrideColor="#1e293b" overrideFinish="matte" edgeThreshold={34} />
          </mesh>
          {/* Contoured Headrest */}
          <mesh position={[0, 0.16, -0.18]}>
            <boxGeometry args={[0.20, 0.12, 0.09]} />
            <CadMaterial overrideColor="#0f172a" overrideFinish="carbon" edgeThreshold={34} />
          </mesh>
          {/* Driver Helmet + Visor */}
          <mesh position={[0, 0.17, -0.04]}>
            <sphereGeometry args={[0.115, 20, 16]} />
            <CadMaterial overrideColor="#f8fafc" overrideFinish="gloss" edgeThreshold={35} />
          </mesh>
          <mesh position={[0, 0.18, 0.04]} rotation={[0.12, 0, 0]}>
            <cylinderGeometry args={[0.105, 0.105, 0.055, 16, 1, false, -0.9, 1.8]} />
            <CadMaterial overrideColor="#0284c7" overrideFinish="gloss" edgeThreshold={35} />
          </mesh>
        </group>

        {/* Continuous Wrap-Around Front & Rear Light Blades */}
        <mesh geometry={staticGeos.frontLightBar}>
          <CadMaterial
            overrideColor="#e0f2fe"
            overrideFinish="gloss"
            emissiveColor="#38bdf8"
            emissiveIntensity={mode === 'sketch' ? 0 : 2.6}
          />
        </mesh>
        <mesh geometry={staticGeos.rearLightBar}>
          <CadMaterial
            overrideColor="#fecdd3"
            overrideFinish="gloss"
            emissiveColor="#f97316"
            emissiveIntensity={mode === 'sketch' ? 0 : 2.8}
          />
        </mesh>

        {/* Multi-Element NACA Front Wing with Rolled-Up Tips & Cutout Endplates */}
        <group position={[0, 0.075, 2.28]} onClick={onSelectWing}>
          <mesh geometry={staticGeos.frontWingMain} castShadow>
            <CadMaterial partId="aeroWing" edgeThreshold={32} />
          </mesh>
          <mesh geometry={staticGeos.frontWingFlap} position={[0, 0.048, -0.18]} rotation={[0.14, 0, 0]} castShadow>
            <CadMaterial partId="aeroWing" edgeThreshold={32} />
          </mesh>
          <mesh geometry={staticGeos.frontEndplate} position={[-0.97, 0.08, -0.06]}>
            <CadMaterial partId="aeroWing" edgeThreshold={30} />
          </mesh>
          <mesh geometry={staticGeos.frontEndplate} position={[0.97, 0.08, -0.06]}>
            <CadMaterial partId="aeroWing" edgeThreshold={30} />
          </mesh>
        </group>

        {/* Curved Venturi Diffuser Strakes */}
        <group position={[0, 0.11, -2.08]} onClick={onSelectWing}>
          {[-0.58, -0.32, 0.32, 0.58].map((sx) => (
            <mesh key={sx} geometry={staticGeos.diffuserStrake} position={[sx, 0, 0]}>
              <CadMaterial partId="aeroWing" edgeThreshold={30} />
            </mesh>
          ))}
        </group>

        {/* Central Swan-Neck Dual-Element NACA Rear Wing & Cutout Endplates */}
        <group position={[0, rearDeckY + 0.02, -1.96]} onClick={onSelectWing}>
          {/* Central Swan-Neck Pylon */}
          <mesh geometry={staticGeos.swanNeckPylon} position={[0, -0.04, 0.22]} castShadow>
            <CadMaterial partId="aeroWing" edgeThreshold={30} />
          </mesh>

          {/* Main NACA Wing Plane */}
          <mesh geometry={staticGeos.rearWingMain} position={[0, 0.40, -0.14]} castShadow>
            <CadMaterial partId="aeroWing" edgeThreshold={32} />
          </mesh>

          {/* Active Articulated Rear Wing Flap (rotates cleanly around hinge) */}
          <group position={[0, 0.45, -0.28]} rotation={[-wingRad, 0, 0]}>
            <mesh geometry={staticGeos.rearWingFlap} position={[0, 0.01, -0.08]} castShadow>
              <CadMaterial partId="aeroWing" edgeThreshold={32} />
            </mesh>
          </group>

          {/* Sculpted Curved Endplates with Cutout Slots */}
          <mesh geometry={staticGeos.rearEndplate} position={[-0.95, 0.39, -0.18]}>
            <CadMaterial partId="aeroWing" edgeThreshold={30} />
          </mesh>
          <mesh geometry={staticGeos.rearEndplate} position={[0.95, 0.39, -0.18]}>
            <CadMaterial partId="aeroWing" edgeThreshold={30} />
          </mesh>
        </group>

        {/* Curved Mid-Engine to Tail Titanium Exhaust Runners */}
        {staticGeos.exhaustPipes.map((pipeGeo, idx) => (
          <mesh key={idx} geometry={pipeGeo}>
            <CadMaterial
              overrideColor="#94a3b8"
              overrideFinish="brushed"
              emissiveColor="#f97316"
              emissiveIntensity={exhaustGlow}
              edgeThreshold={35}
            />
          </mesh>
        ))}

        {/* Mid-Rear Power Unit Sized Inside Engine Bay */}
        {subject === 'combined' && (
          <EngineAssembly position={[0, 0.14, -0.78]} scale={0.78} />
        )}
      </group>

      {/* Double Wishbones & Pushrod Suspension at all 4 Corners */}
      {wheelCoords.map((wc, idx) => (
        <group key={`susp-${idx}`}>
          <SuspensionCorner side={wc.side} zAxle={wc.z} />
          <group position={[wc.x, wc.y, wc.z]}>
            <ForgeWheel
              side={wc.side}
              isRear={wc.isRear}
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

      {/* Clean Sketch Mode Dimension Lines & Optional Dashed Hidden Overlay */}
      {mode === 'sketch' && showDimensions && (
        <SketchDimensionLines
          heightM={totalHeightM}
          showHiddenLines={showHiddenLines}
          bodyGeo={bodyGeometry}
        />
      )}
    </group>
  );
}

/**
 * Hybrid Vehicle Component: probes /models/forge-arc.glb (Draco); falls back to procedural FORGE ARC.
 */
export function AeroVehicle() {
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

  if (hasCustomGlb) {
    return (
      <GlbErrorBoundary fallback={<ProceduralForgeArc />}>
        <HybridForgeArcGlb />
      </GlbErrorBoundary>
    );
  }

  return <ProceduralForgeArc />;
}
