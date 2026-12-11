import { useEffect, useRef, useState } from 'react';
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
import { useStudioStore } from '../../store/useStudioStore';
import { AeroVehicle } from '../models/AeroVehicle';
import { EngineAssembly } from '../models/EngineAssembly';
import { WindTunnelFX } from './WindTunnelFX';

function SceneExposer({
  onReady,
  onCanvasReady,
}: {
  onReady: (scene: THREE.Scene) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}) {
  const { scene, gl } = useThree();
  useEffect(() => {
    onReady(scene);
    onCanvasReady?.(gl.domElement);
  }, [scene, gl, onReady, onCanvasReady]);
  return null;
}

function CameraRig({ showEngineOnly }: { showEngineOnly: boolean }) {
  const cameraPreset = useStudioStore((s) => s.cameraPreset);
  const cameraNonce = useStudioStore((s) => s.cameraNonce);
  const mode = useStudioStore((s) => s.mode);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  // Low 3/4 front hero default angle framed with full margin
  const startPos = useRef(new THREE.Vector3(4.9, 1.32, 5.2));
  const startTarget = useRef(new THREE.Vector3(0, 0.42, 0));
  const desiredPos = useRef(new THREE.Vector3(4.9, 1.32, 5.2));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.42, 0));
  const progressRef = useRef(1);
  const transitioning = useRef(false);

  useEffect(() => {
    startPos.current.copy(camera.position);
    if (controlsRef.current) {
      startTarget.current.copy(controlsRef.current.target);
    }

    if (showEngineOnly) {
      desiredTarget.current.set(0, 0.46, 0);
      if (cameraPreset === 'side') desiredPos.current.set(1.9, 0.55, 0);
      else if (cameraPreset === 'front') desiredPos.current.set(0, 0.55, 1.9);
      else if (cameraPreset === 'top') desiredPos.current.set(0, 2.2, 0.05);
      else desiredPos.current.set(1.28, 0.85, 1.48);
    } else {
      desiredTarget.current.set(0, 0.42, 0);
      if (cameraPreset === 'side') desiredPos.current.set(8.4, 0.78, 0);
      else if (cameraPreset === 'front') desiredPos.current.set(0, 0.72, 6.2);
      else if (cameraPreset === 'top') desiredPos.current.set(0, 8.8, 0.05);
      else desiredPos.current.set(4.9, 1.32, 5.2);
    }
    progressRef.current = 0;
    transitioning.current = true;
  }, [cameraPreset, cameraNonce, showEngineOnly, mode, camera]);

  useFrame((_, delta) => {
    if (!transitioning.current || !controlsRef.current) return;
    progressRef.current = Math.min(1, progressRef.current + delta / 1.2);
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
      minDistance={0.65}
      maxDistance={15}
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
}: {
  onSceneReady: (scene: THREE.Scene) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}) {
  const mode = useStudioStore((s) => s.mode);
  const subject = useStudioStore((s) => s.subject);
  const [dpr, setDpr] = useState(1.5);

  const isSketch = mode === 'sketch';
  const showEngineOnly = subject === 'engine' || mode === 'dyno';

  return (
    <Canvas
      shadows
      dpr={dpr}
      camera={{
        position: showEngineOnly ? [1.28, 0.85, 1.48] : [4.9, 1.32, 5.2],
        fov: 37,
        near: 0.05,
        far: 120,
      }}
      gl={{
        antialias: true,
        preserveDrawingBuffer: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
    >
      <PerformanceMonitor
        onIncline={() => setDpr(Math.min(2, window.devicePixelRatio || 1.5))}
        onDecline={() => setDpr(1)}
      />

      <SceneExposer onReady={onSceneReady} onCanvasReady={onCanvasReady} />

      <color attach="background" args={[isSketch ? '#F7F8FA' : '#07090C']} />
      {!isSketch && <fog attach="fog" args={['#07090C', 13, 32]} />}

      {isSketch ? (
        <>
          <ambientLight intensity={1.45} />
          <directionalLight position={[5, 8, 5]} intensity={0.42} />
          <directionalLight position={[-4, 5, -4]} intensity={0.22} />
        </>
      ) : (
        <>
          <ambientLight intensity={0.28} />
          <directionalLight
            position={[5, 8, 4]}
            intensity={1.6}
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <spotLight
            position={[-5, 6, -4]}
            angle={0.45}
            penumbra={0.85}
            intensity={1.4}
            color="#38bdf8"
          />
          <spotLight
            position={[4, 4, -5]}
            angle={0.5}
            penumbra={0.9}
            intensity={1.1}
            color="#fb923c"
          />
          <Environment resolution={256}>
            <group rotation={[-Math.PI / 3, 0, 1]}>
              <Lightformer
                form="rect"
                intensity={2.5}
                position={[0, 5, -2]}
                scale={[10, 4, 1]}
                color="#ffffff"
              />
              <Lightformer
                form="rect"
                intensity={1.7}
                position={[-5, 2, 2]}
                rotation={[0, Math.PI / 2, 0]}
                scale={[8, 2, 1]}
                color="#bae6fd"
              />
              <Lightformer
                form="rect"
                intensity={1.3}
                position={[5, 2, 2]}
                rotation={[0, -Math.PI / 2, 0]}
                scale={[8, 2, 1]}
                color="#fed7aa"
              />
            </group>
          </Environment>
        </>
      )}

      {isSketch ? (
        <Grid
          position={[0, -0.002, 0]}
          args={[26, 26]}
          cellSize={0.25}
          cellThickness={0.55}
          cellColor="#cbd5e1"
          sectionSize={1.0}
          sectionThickness={1.1}
          sectionColor="#475569"
          fadeDistance={18}
          fadeStrength={1.2}
          infiniteGrid
        />
      ) : (
        <>
          {/* Reflective Showroom Floor */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow>
            <planeGeometry args={[36, 36]} />
            <MeshReflectorMaterial
              blur={[240, 80]}
              resolution={512}
              mixBlur={0.9}
              mixStrength={26}
              roughness={0.42}
              depthScale={1}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.4}
              color="#090c11"
              metalness={0.62}
              mirror={0.4}
            />
          </mesh>
          <Grid
            position={[0, 0.001, 0]}
            args={[26, 26]}
            cellSize={0.5}
            cellThickness={0.45}
            cellColor="#141c2b"
            sectionSize={2}
            sectionThickness={0.9}
            sectionColor="#223047"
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
  );
}
