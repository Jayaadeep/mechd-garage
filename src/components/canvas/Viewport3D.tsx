import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ContactShadows,
  Environment,
  Grid,
  Lightformer,
  MeshReflectorMaterial,
  OrbitControls,
  PerformanceMonitor,
} from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { ViewportCaptureHandle } from '../../lib/exporters';
import { useStudioStore } from '../../store/useStudioStore';
import { AeroVehicle } from '../models/AeroVehicle';
import { EngineAssembly } from '../models/EngineAssembly';
import { emitProjectedAnchors, type ProjectedAnchor } from '../sketch/sketchLabelChannel';
import { sketchAnchorWorldMap } from '../sketch/explodedCatalog';
import { PAPER_COLOR_HEX } from './TechnicalLineArt';
import { WindTunnelFX } from './WindTunnelFX';

function SceneExposer({
  onReady,
  onCanvasReady,
  onCaptureReady,
}: {
  onReady: (scene: THREE.Scene) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
  onCaptureReady?: (handle: ViewportCaptureHandle) => void;
}) {
  const { scene, gl, camera } = useThree();
  useEffect(() => {
    onReady(scene);
    onCanvasReady?.(gl.domElement);
    onCaptureReady?.({ scene, camera, gl });
  }, [scene, gl, camera, onReady, onCanvasReady, onCaptureReady]);
  return null;
}

/**
 * Headless R3F loop controller for Sketch CAD mode:
 * - Advances `explodeProgress` smoothly when `explodePlaying` is true.
 * - Projects registered world part centroids onto 2D screen coordinates for DOM labels.
 */
function SketchLoopController() {
  const projVec = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, size }, delta) => {
    const state = useStudioStore.getState();
    if (state.mode !== 'sketch') return;

    if (state.explodePlaying) {
      const next = state.explodeProgress + delta * 0.28 * state.explodeSpeed;
      if (next >= 1) {
        state.setSketchState({ explodeProgress: 1, explodePlaying: false });
      } else {
        state.setSketchState({ explodeProgress: next });
      }
    }

    const out: ProjectedAnchor[] = [];
    sketchAnchorWorldMap.forEach((worldPos, id) => {
      projVec.copy(worldPos).project(camera);
      const x = (projVec.x * 0.5 + 0.5) * size.width;
      const y = (-projVec.y * 0.5 + 0.5) * size.height;
      const distance = camera.position.distanceTo(worldPos);
      const visible =
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        projVec.z >= -1 &&
        projVec.z <= 1;
      out.push({ id, x, y, ndcZ: projVec.z, distance, visible });
    });

    emitProjectedAnchors(out, size.width, size.height);
  });

  return null;
}

function CameraRig({ showEngineOnly }: { showEngineOnly: boolean }) {
  const cameraPreset = useStudioStore((s) => s.cameraPreset);
  const cameraNonce = useStudioStore((s) => s.cameraNonce);
  const mode = useStudioStore((s) => s.mode);
  const sketchAutoOrbit = useStudioStore((s) => s.sketchAutoOrbit);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();

  const isSketch = mode === 'sketch';

  const startPos = useRef(new THREE.Vector3(9.5, 3.1, 10.1));
  const startTarget = useRef(new THREE.Vector3(0, 0.56, 0));
  const desiredPos = useRef(new THREE.Vector3(9.5, 3.1, 10.1));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.56, 0));
  const progressRef = useRef(1);
  const transitioning = useRef(false);

  // Use orthographic-feeling low FOV (24°) in Sketch mode, balanced 37° in 3D modes
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const nextFov = isSketch ? 24 : 37;
      if (camera.fov !== nextFov) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }
  }, [camera, isSketch]);

  useEffect(() => {
    startPos.current.copy(camera.position);
    if (controlsRef.current) {
      startTarget.current.copy(controlsRef.current.target);
    }

    const aspect = size.width / Math.max(1, size.height);
    const aspectMul = aspect < 1.25 ? Math.min(2.85, 1.25 / Math.max(0.42, aspect)) : 1.0;
    const fovScale = isSketch
      ? (showEngineOnly ? 2.42 : 1.98) * aspectMul
      : aspect < 0.85
        ? 1.25
        : 1.0;

    if (showEngineOnly) {
      desiredTarget.current.set(0, isSketch ? 0.58 : 0.46, 0);
      if (cameraPreset === 'side') desiredPos.current.set(1.9 * fovScale, 0.72, 0);
      else if (cameraPreset === 'front') desiredPos.current.set(0, 0.72, 1.9 * fovScale);
      else if (cameraPreset === 'top') desiredPos.current.set(0, 2.3 * fovScale, 0.05);
      else desiredPos.current.set(1.42 * fovScale, 1.04 * fovScale, 1.62 * fovScale);
    } else {
      desiredTarget.current.set(0, isSketch ? 0.52 : 0.42, 0);
      if (cameraPreset === 'side') desiredPos.current.set(8.6 * fovScale, 0.86, 0);
      else if (cameraPreset === 'front') desiredPos.current.set(0, 0.78, 6.4 * fovScale);
      else if (cameraPreset === 'top') desiredPos.current.set(0, 9.0 * fovScale, 0.05);
      else desiredPos.current.set(4.95 * fovScale, 1.62 * fovScale, 5.25 * fovScale);
    }
    progressRef.current = 0;
    transitioning.current = true;
  }, [cameraPreset, cameraNonce, showEngineOnly, isSketch, camera, size.width, size.height]);

  useFrame((_, delta) => {
    if (!transitioning.current || !controlsRef.current) return;
    progressRef.current = Math.min(1, progressRef.current + delta / 1.05);
    const t = 1 - Math.pow(1 - progressRef.current, 4);
    camera.position.lerpVectors(startPos.current, desiredPos.current, t);
    controlsRef.current.target.lerpVectors(startTarget.current, desiredTarget.current, t);
    controlsRef.current.update();
    if (progressRef.current >= 1) {
      transitioning.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      autoRotate={isSketch && sketchAutoOrbit}
      autoRotateSpeed={0.85}
      minDistance={0.65}
      maxDistance={32}
      maxPolarAngle={Math.PI / 2 - 0.02}
      onStart={() => {
        transitioning.current = false;
      }}
    />
  );
}

export function Viewport3D({
  onSceneReady,
  onCanvasReady,
  onCaptureReady,
}: {
  onSceneReady: (scene: THREE.Scene) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
  onCaptureReady?: (handle: ViewportCaptureHandle) => void;
}) {
  const mode = useStudioStore((s) => s.mode);
  const subject = useStudioStore((s) => s.subject);
  const setCameraPreset = useStudioStore((s) => s.setCameraPreset);
  const setSketchState = useStudioStore((s) => s.setSketchState);
  const [dpr, setDpr] = useState(1.5);

  const isSketch = mode === 'sketch';
  const showEngineOnly = subject === 'engine' || mode === 'dyno';

  const handleDoubleClick = () => {
    if (isSketch) {
      setSketchState({ sketchFocusedPart: null });
      setCameraPreset('iso');
    }
  };

  return (
    <div className="h-full w-full" onDoubleClick={handleDoubleClick}>
      <Canvas
        shadows
        dpr={dpr}
        camera={{
          position: showEngineOnly ? [2.15, 1.55, 2.45] : [7.6, 2.75, 8.2],
          fov: isSketch ? 24 : 37,
          near: 0.05,
          far: 140,
        }}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
      >
        <PerformanceMonitor
          onIncline={() => setDpr(Math.min(2, window.devicePixelRatio || 1.5))}
          onDecline={() => setDpr(1)}
        />

        <SceneExposer
          onReady={onSceneReady}
          onCanvasReady={onCanvasReady}
          onCaptureReady={onCaptureReady}
        />

        <color attach="background" args={[isSketch ? PAPER_COLOR_HEX : '#151514']} />
        {!isSketch && <fog attach="fog" args={['#151514', 14, 34]} />}

        {isSketch ? (
          <>
            <ambientLight intensity={1.15} />
          </>
        ) : (
          <>
            <ambientLight intensity={0.26} />
            <directionalLight
              position={[5, 8, 4]}
              intensity={1.5}
              color="#fff8f3"
              castShadow
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
            />
            <spotLight
              position={[-5, 6, -4]}
              angle={0.45}
              penumbra={0.85}
              intensity={1.35}
              color="#33b3f1"
            />
            <spotLight
              position={[4.5, 3.8, -4.5]}
              angle={0.48}
              penumbra={0.85}
              intensity={1.75}
              color="#ffc7a8"
            />
            <Environment resolution={256}>
              <group rotation={[-Math.PI / 3, 0, 1]}>
                <Lightformer
                  form="rect"
                  intensity={2.4}
                  position={[0, 5, -2]}
                  scale={[10, 4, 1]}
                  color="#fff8f3"
                />
                <Lightformer
                  form="rect"
                  intensity={1.4}
                  position={[-5, 2, 2]}
                  rotation={[0, Math.PI / 2, 0]}
                  scale={[8, 2, 1]}
                  color="#bae6fd"
                />
                <Lightformer
                  form="rect"
                  intensity={2.0}
                  position={[5, 2, 2]}
                  rotation={[0, -Math.PI / 2, 0]}
                  scale={[8, 2, 1]}
                  color="#ffc7a8"
                />
              </group>
            </Environment>
          </>
        )}

        {isSketch ? (
          <Grid
            name="SketchFloor"
            position={[0, -0.003, 0]}
            args={[28, 28]}
            cellSize={0.5}
            cellThickness={0.32}
            cellColor="#CFC8C2"
            sectionSize={2.0}
            sectionThickness={0.6}
            sectionColor="#B5AEA8"
            fadeDistance={18}
            fadeStrength={1.6}
            infiniteGrid
          />
        ) : (
          <>
            {/* Reflective Optical Charcoal Floor */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow>
              <planeGeometry args={[36, 36]} />
              <MeshReflectorMaterial
                blur={[240, 80]}
                resolution={512}
                mixBlur={0.9}
                mixStrength={26}
                roughness={0.44}
                depthScale={1}
                minDepthThreshold={0.4}
                maxDepthThreshold={1.4}
                color="#161514"
                metalness={0.62}
                mirror={0.38}
              />
            </mesh>
            <Grid
              position={[0, 0.001, 0]}
              args={[26, 26]}
              cellSize={0.5}
              cellThickness={0.45}
              cellColor="#262422"
              sectionSize={2}
              sectionThickness={0.9}
              sectionColor="#36322F"
              fadeDistance={18}
              fadeStrength={1.5}
              infiniteGrid
            />
            <ContactShadows
              position={[0, 0.002, 0]}
              opacity={0.65}
              scale={12}
              blur={2.0}
              far={4}
            />
          </>
        )}

        {showEngineOnly ? (
          <group position={[0, 0.04, 0]}>
            <EngineAssembly scale={2.2} />
          </group>
        ) : (
          <AeroVehicle />
        )}

        <WindTunnelFX />
        <SketchLoopController />
        <CameraRig showEngineOnly={showEngineOnly} />

        {/* Selective Bloom strictly on emissive parts (luminanceThreshold > 1.0) */}
        {!isSketch && (
          <EffectComposer multisampling={0}>
            <Bloom
              mipmapBlur
              luminanceThreshold={1.05}
              luminanceSmoothing={0.25}
              intensity={0.72}
            />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
