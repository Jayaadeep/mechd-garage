import { useEffect, useMemo, useRef } from 'react';
import {
  Edges,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
} from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { solveSliderCrank } from '../../simulation/engineMath';

export type HeroStageMode = 'hero' | 'sketch' | 'paint' | 'dyno' | 'aero';

function ShowcaseTurntable({
  stage,
  headlightsOn,
  engineRevving,
  mouseRef,
}: {
  stage: HeroStageMode;
  headlightsOn: boolean;
  engineRevving: boolean;
  mouseRef: React.RefObject<{ x: number; y: number }>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const carShellRef = useRef<THREE.Group>(null);
  const engineGroupRef = useRef<THREE.Group>(null);
  const pistonRefs = useRef<(THREE.Mesh | null)[]>([]);
  const streamMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const { camera } = useThree();

  const isSketch = stage === 'sketch';
  const isPaint = stage === 'paint';
  const isDyno = stage === 'dyno';
  const isAero = stage === 'aero';

  // Sculpted streamlined showcase body
  const bodyGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(-2.15, 0.14),
      new THREE.Vector2(-1.55, 0.09),
      new THREE.Vector2(1.55, 0.09),
      new THREE.Vector2(2.22, 0.11),
      new THREE.Vector2(2.14, 0.25),
      new THREE.Vector2(1.42, 0.48),
      new THREE.Vector2(0.75, 0.56),
      new THREE.Vector2(0.05, 0.96),
      new THREE.Vector2(-0.78, 0.92),
      new THREE.Vector2(-1.58, 0.62),
      new THREE.Vector2(-2.16, 0.54),
    ];
    const shape = new THREE.Shape(pts);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.56,
      bevelEnabled: true,
      bevelSegments: 5,
      bevelSize: 0.11,
      bevelThickness: 0.14,
    });
    geo.translate(0, 0, -0.78);
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => bodyGeo.dispose();
  }, [bodyGeo]);

  const streamData = useMemo(() => {
    const arr: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < 90; i++) {
      arr.push({
        x: ((i % 9) - 4) * 0.22,
        y: 0.25 + (Math.floor(i / 9) % 3) * 0.28,
        z: 3.4 - (i / 90) * 6.8,
      });
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    // Gentle turntable rotation + rev vibration
    if (rootRef.current) {
      rootRef.current.rotation.y += delta * (isDyno ? 0.28 : 0.22);
      if (engineRevving) {
        rootRef.current.position.y = Math.sin(t * 48) * 0.004;
      } else {
        rootRef.current.position.y = THREE.MathUtils.lerp(rootRef.current.position.y, 0, 0.1);
      }
    }

    // Smooth mouse parallax on camera (offset target slightly left so car frames on right half on desktop)
    const mx = mouseRef.current?.x ?? 0;
    const my = mouseRef.current?.y ?? 0;
    const targetCamX = 4.1 + mx * 0.55;
    const targetCamY = (isDyno ? 1.7 : 1.48) - my * 0.28;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, 0.06);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, 0.06);
    camera.lookAt(-0.45, 0.45, 0);

    // Exploded / elevated engine motion in Dyno stage
    if (engineGroupRef.current) {
      const targetEngineY = isDyno ? 0.72 : 0.34;
      engineGroupRef.current.position.y = THREE.MathUtils.lerp(
        engineGroupRef.current.position.y,
        targetEngineY,
        0.08
      );
    }

    // Live piston motion
    const rpmSpeed = engineRevving ? 26 : isDyno ? 16 : 6;
    pistonRefs.current.forEach((p, idx) => {
      if (!p) return;
      const phase = idx * (Math.PI / 2);
      const { pistonOffset } = solveSliderCrank(t * rpmSpeed + phase, 0.04, 0.12);
      p.position.y = pistonOffset + (isDyno ? (idx % 2) * 0.04 : 0);
    });

    // Wind tunnel streamlines in Aero stage
    if (streamMeshRef.current && isAero) {
      for (let i = 0; i < streamData.length; i++) {
        const s = streamData[i];
        s.z -= delta * 6.5;
        if (s.z < -3.4) s.z = 3.4;
        const arc = Math.abs(s.x) < 0.9 && Math.abs(s.z) < 2.2
          ? Math.cos((s.z / 2.2) * (Math.PI / 2)) * 0.52
          : 0;
        dummy.position.set(s.x, s.y + arc, s.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        streamMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      streamMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const bodyColor = isPaint ? '#ff7d36' : isAero ? '#33b3f1' : '#262422';

  return (
    <>
      <color attach="background" args={[isSketch ? '#DFD9D4' : '#151514']} />
      <ambientLight intensity={isSketch ? 1.3 : 0.3} />
      <directionalLight position={[5, 7, 4]} intensity={isSketch ? 0.5 : 1.45} color="#fff8f3" />
      <spotLight
        position={[-4, 5, -3]}
        intensity={engineRevving ? 2.8 : 1.7}
        color={engineRevving || isDyno ? '#ff7d36' : '#ffc7a8'}
      />

      {!isSketch && (
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={2.4}
            position={[0, 5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[10, 4, 1]}
            color="#fff8f3"
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            position={[-5, 2, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[6, 2, 1]}
            color="#33b3f1"
          />
          <Lightformer
            form="rect"
            intensity={2.1}
            position={[5, 2, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[6, 2, 1]}
            color="#ffc7a8"
          />
        </Environment>
      )}

      {/* Reflective Optical Charcoal Turntable */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[4.4, 48]} />
        {isSketch ? (
          <meshStandardMaterial color="#d6cfc9" roughness={0.92} />
        ) : (
          <MeshReflectorMaterial
            blur={[260, 80]}
            resolution={512}
            mixBlur={0.9}
            mixStrength={32}
            roughness={0.4}
            depthScale={1}
            color="#171615"
            metalness={0.65}
            mirror={0.42}
          />
        )}
      </mesh>

      {/* Turntable Ring Accent */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[3.15, 3.22, 64]} />
        <meshBasicMaterial
          color={engineRevving || isDyno ? '#ff7d36' : isSketch ? '#2c2825' : '#ffc7a8'}
          transparent
          opacity={0.42}
        />
      </mesh>

      <group ref={rootRef}>
        <group ref={carShellRef} position={[0, 0.06, 0]}>
          <mesh geometry={bodyGeo}>
            {isSketch ? (
              <>
                <meshStandardMaterial
                  color="#ffffff"
                  transparent
                  opacity={0.35}
                  roughness={0.9}
                />
                <Edges threshold={18} color="#0f172a" />
              </>
            ) : (
              <meshPhysicalMaterial
                color={bodyColor}
                metalness={isPaint ? 0.85 : 0.72}
                roughness={isPaint ? 0.16 : 0.24}
                clearcoat={1}
                clearcoatRoughness={0.06}
                transparent={isDyno}
                opacity={isDyno ? 0.22 : 1}
              />
            )}
          </mesh>

          {/* Front Continuous Blade Light Bar (reacts to headlightsOn) */}
          <mesh position={[0, 0.24, 2.25]}>
            <boxGeometry args={[1.48, 0.035, 0.05]} />
            <meshStandardMaterial
              color="#e0f2fe"
              emissive={headlightsOn ? '#38bdf8' : '#0284c7'}
              emissiveIntensity={headlightsOn ? 3.5 : isSketch ? 0 : 0.7}
            />
          </mesh>

          {/* Rear Continuous Blade Light Bar */}
          <mesh position={[0, 0.45, -2.22]}>
            <boxGeometry args={[1.42, 0.035, 0.05]} />
            <meshStandardMaterial
              color="#fda4af"
              emissive="#f97316"
              emissiveIntensity={engineRevving ? 3.2 : isSketch ? 0 : 1.4}
            />
          </mesh>

          {/* Rear Aero Wing */}
          <mesh position={[0, 0.88, -2.02]}>
            <boxGeometry args={[1.82, 0.03, 0.28]} />
            {isSketch ? (
              <>
                <meshStandardMaterial color="#ffffff" />
                <Edges color="#0f172a" />
              </>
            ) : (
              <meshPhysicalMaterial color="#11151b" metalness={0.5} roughness={0.25} clearcoat={0.8} />
            )}
          </mesh>

          {/* 4 Wheels */}
          {[
            [-0.92, 0.34, 1.38],
            [0.92, 0.34, 1.38],
            [-0.94, 0.34, -1.36],
            [0.94, 0.34, -1.36],
          ].map(([wx, wy, wz], idx) => (
            <group key={idx} position={[wx, wy, wz]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.34, 0.34, 0.28, 28]} />
                {isSketch ? (
                  <>
                    <meshStandardMaterial color="#ffffff" />
                    <Edges color="#0f172a" />
                  </>
                ) : (
                  <meshStandardMaterial color="#0f172a" roughness={0.82} />
                )}
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.22, 0.22, 0.29, 18]} />
                <meshStandardMaterial color={isSketch ? '#cbd5e1' : '#64748b'} metalness={0.85} roughness={0.25} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Visible Power Unit Assembly (elevates & explodes slightly in Dyno stage) */}
        <group ref={engineGroupRef} position={[0, 0.34, -0.72]}>
          <mesh>
            <boxGeometry args={[0.42, 0.24, 0.72]} />
            {isSketch ? (
              <>
                <meshStandardMaterial color="#ffffff" transparent opacity={0.4} />
                <Edges color="#0f172a" />
              </>
            ) : (
              <meshStandardMaterial
                color="#334155"
                metalness={0.8}
                roughness={0.3}
                transparent={isDyno}
                opacity={isDyno ? 0.45 : 1}
              />
            )}
          </mesh>
          {[0, 1, 2, 3].map((idx) => (
            <mesh
              key={idx}
              ref={(el) => {
                pistonRefs.current[idx] = el;
              }}
              position={[(idx % 2 === 0 ? -1 : 1) * 0.11, 0.15, (Math.floor(idx / 2) - 0.5) * 0.25]}
            >
              <cylinderGeometry args={[0.055, 0.055, 0.08, 16]} />
              <meshStandardMaterial
                color="#e2e8f0"
                emissive={engineRevving || isDyno ? '#f97316' : '#000000'}
                emissiveIntensity={engineRevving ? 0.9 : isDyno ? 0.45 : 0}
                metalness={0.9}
                roughness={0.2}
              />
            </mesh>
          ))}
        </group>

        {/* Aero Streamlines */}
        <instancedMesh
          ref={streamMeshRef}
          visible={isAero}
          args={[undefined, undefined, streamData.length]}
        >
          <boxGeometry args={[0.015, 0.015, 0.45]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} />
        </instancedMesh>
      </group>
    </>
  );
}

export function HeroStageCanvas({
  stage = 'hero',
  headlightsOn = false,
  engineRevving = false,
}: {
  stage?: HeroStageMode;
  headlightsOn?: boolean;
  engineRevving?: boolean;
}) {
  const mouseRef = useRef({ x: 0, y: 0 });

  return (
    <div
      className="h-full w-full"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current = {
          x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
          y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
        };
      }}
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [3.8, 1.45, 4.2], fov: 36, near: 0.1, far: 60 }}
        gl={{ antialias: true }}
      >
        <ShowcaseTurntable
          stage={stage}
          headlightsOn={headlightsOn}
          engineRevving={engineRevving}
          mouseRef={mouseRef}
        />
      </Canvas>
    </div>
  );
}
