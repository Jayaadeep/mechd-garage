import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { detectModelFormat, resolveIdbModelUrl } from '../../services/localModelStore';
import { type PaintablePartId, useStudioStore } from '../../store/useStudioStore';
import { ExplodedMeshAutoSplitter } from '../sketch/ExplodedMeshAutoSplitter';
import { ArchetypeVehicle } from './ArchetypeVehicle';

function classifyMeshPart(meshName: string): PaintablePartId | 'glass' | 'ignore' {
  const n = meshName.toLowerCase();
  if (/glass|window|windshield|windscreen|canopy/.test(n)) return 'glass';
  if (/wheel|tire|tyre|rim|roue|alloy/.test(n)) return 'wheels';
  if (/caliper|brake_pad/.test(n)) return 'calipers';
  if (/wing|spoiler|diffuser|splitter|aero/.test(n)) return 'aeroWing';
  if (/engine|motor|exhaust|manifold|turbo/.test(n)) return 'engineBlock';
  if (/body|chassis|hood|bonnet|door|fender|bumper|roof|paint|shell|car/.test(n)) return 'body';
  return 'ignore';
}

function isWheelNodeName(name: string): boolean {
  return /wheel|tire|tyre|rim|roue/.test(name.toLowerCase());
}

/**
 * Loads ANY real 3D model URL into MechD:
 *  - Official Sketchfab cached GLB (`idb://sf-<uid>`)
 *  - Student drag-and-drop private files (`idb://local-...`) in .glb / .gltf / .stl / .obj
 *  - Bundled CC0 / MIT starter GLBs (`/models/cc0/...`)
 *
 * Automatically centers at origin with bottom flush at y = 0, scales to real vehicle length,
 * preserves world matrices for clean Sketch exploded inspection (1-click per part!),
 * spins detected wheel nodes during wind tunnel runs, and enforces CC-BY-ND viewOnly paint lock.
 */
export function LoadedRealVehicle({ modelUrl }: { modelUrl: string }) {
  const mode = useStudioStore((s) => s.mode);
  const lengthM = useStudioStore((s) => s.vehicle.lengthM ?? 4.4);
  const rideHeightMm = useStudioStore((s) => s.vehicle.rideHeightMm);
  const customModelViewOnly = useStudioStore((s) => s.vehicle.customModelViewOnly);
  const paint = useStudioStore((s) => s.paint);
  const simRunning = useStudioStore((s) => s.simRunning);
  const powerHp = useStudioStore((s) => s.telemetry.powerHp);

  const [loadedGroup, setLoadedGroup] = useState<THREE.Group | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const wheelSpinRefs = useRef<THREE.Object3D[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setLoadedGroup(null);

    async function loadAsset() {
      let resolvedUrl = modelUrl;
      let fmt = detectModelFormat(modelUrl);

      if (modelUrl.startsWith('idb://')) {
        const res = await resolveIdbModelUrl(modelUrl);
        if (!res) {
          throw new Error('Cached 3D asset could not be found in IndexedDB.');
        }
        resolvedUrl = res.objectUrl;
        fmt = res.format;
      }

      let rawGroup: THREE.Group;

      if (fmt === 'stl') {
        const loader = new STLLoader();
        const geo = await loader.loadAsync(resolvedUrl);
        geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({
          color: '#d4d0c8',
          metalness: 0.35,
          roughness: 0.4,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = 'Imported_STL_Part';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        rawGroup = new THREE.Group();
        rawGroup.add(mesh);
      } else if (fmt === 'obj') {
        const loader = new OBJLoader();
        rawGroup = await loader.loadAsync(resolvedUrl);
      } else {
        const draco = new DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.5/');
        const loader = new GLTFLoader();
        loader.setDRACOLoader(draco);
        const gltf = await loader.loadAsync(resolvedUrl);
        rawGroup = new THREE.Group();
        rawGroup.add(gltf.scene);
        draco.dispose();
      }

      // Normalize scale, center X/Z at 0, place bottom flush on ground y = 0
      rawGroup.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(rawGroup);
      const rawSize = new THREE.Vector3();
      const rawCenter = new THREE.Vector3();
      rawBox.getSize(rawSize);
      rawBox.getCenter(rawCenter);

      // Align longest horizontal dimension along Z (forward/back)
      const shouldRotateY = rawSize.x > rawSize.z * 1.15;
      const normalized = new THREE.Group();
      normalized.name = 'RealVehicleRoot';

      const horizLen = Math.max(rawSize.x, rawSize.z, 0.001);
      const targetLen = THREE.MathUtils.clamp(lengthM, 2.4, 7.5);
      const scale = targetLen / horizLen;

      const inner = new THREE.Group();
      inner.add(rawGroup);
      if (shouldRotateY) {
        inner.rotation.y = Math.PI / 2;
      }
      inner.scale.setScalar(scale);
      inner.updateMatrixWorld(true);

      const postBox = new THREE.Box3().setFromObject(inner);
      const postCenter = new THREE.Vector3();
      postBox.getCenter(postCenter);
      inner.position.set(-postCenter.x, -postBox.min.y, -postCenter.z);
      inner.updateMatrixWorld(true);

      // Flatten mesh transforms cleanly into normalized direct children so ExplodedMeshAutoSplitter
      // and wheel detection operate accurately with baked transforms.
      const wheels: THREE.Object3D[] = [];
      let meshIdx = 0;

      inner.traverse((obj) => {
        const src = obj as THREE.Mesh;
        if (!src.isMesh || !src.geometry) return;
        meshIdx++;
        const clonedGeo = src.geometry.clone();
        clonedGeo.applyMatrix4(src.matrixWorld);
        if (!clonedGeo.attributes.normal) {
          clonedGeo.computeVertexNormals();
        }
        const cloneMat = Array.isArray(src.material)
          ? src.material.map((m) => m.clone())
          : src.material
            ? src.material.clone()
            : new THREE.MeshStandardMaterial({ color: '#cccccc', roughness: 0.45, metalness: 0.25 });

        const flatMesh = new THREE.Mesh(clonedGeo, cloneMat);
        flatMesh.name = src.name?.trim() || src.parent?.name?.trim() || `Part_${meshIdx}`;
        flatMesh.castShadow = true;
        flatMesh.receiveShadow = true;
        flatMesh.userData.originalMaterials = Array.isArray(cloneMat)
          ? cloneMat.map((m) => m.clone())
          : [cloneMat.clone()];

        if (isWheelNodeName(flatMesh.name) || isWheelNodeName(src.parent?.name ?? '')) {
          // Re-pivot wheels around their own local bounding center so spin animation stays true
          clonedGeo.computeBoundingBox();
          const wBox = clonedGeo.boundingBox;
          if (wBox) {
            const wCenter = new THREE.Vector3();
            wBox.getCenter(wCenter);
            clonedGeo.translate(-wCenter.x, -wCenter.y, -wCenter.z);
            flatMesh.position.copy(wCenter);
          }
          wheels.push(flatMesh);
        }

        normalized.add(flatMesh);
      });

      if (!cancelled) {
        wheelSpinRefs.current = wheels;
        setLoadedGroup(normalized);
      }
    }

    loadAsset().catch((err: unknown) => {
      if (!cancelled) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load 3D model');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [modelUrl, lengthM]);

  // Dispose geometries/materials on unmount
  useEffect(() => {
    return () => {
      if (!loadedGroup) return;
      loadedGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else if (m.material) {
          m.material.dispose();
        }
      });
    };
  }, [loadedGroup]);

  // Optional Paint-mode tinting for editable models (strictly blocked on CC-BY-ND viewOnly models)
  const paintKey = useMemo(() => JSON.stringify(paint), [paint]);
  useEffect(() => {
    if (!loadedGroup || customModelViewOnly || mode !== 'paint') return;
    loadedGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const zone = classifyMeshPart(m.name);
      if (zone === 'ignore' || zone === 'glass') return;
      const spec = paint[zone];
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std && std.color && typeof std.roughness === 'number') {
          std.color.set(spec.color);
          std.roughness =
            spec.finish === 'gloss'
              ? 0.08
              : spec.finish === 'metallic'
                ? 0.2
                : spec.finish === 'matte'
                  ? 0.65
                  : 0.35;
          std.metalness =
            spec.finish === 'brushed'
              ? 0.9
              : spec.finish === 'metallic'
                ? 0.72
                : spec.finish === 'matte'
                  ? 0.1
                  : 0.25;
        }
      }
    });
  }, [loadedGroup, customModelViewOnly, mode, paint, paintKey]);

  useFrame((_, delta) => {
    if (!loadedGroup) return;
    loadedGroup.position.y = (rideHeightMm - 95) * 0.0005;
    if (mode === 'windtunnel' && simRunning && wheelSpinRefs.current.length > 0) {
      const spinRate = Math.min(28, Math.max(4, powerHp * 0.032));
      for (const w of wheelSpinRefs.current) {
        w.rotation.x += delta * spinRate;
      }
    }
  });

  if (loadError) {
    return <ArchetypeVehicle />;
  }

  if (!loadedGroup) {
    return (
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[1.6, 0.45, 3.8]} />
        <meshStandardMaterial color="#383430" wireframe transparent opacity={0.45} />
      </mesh>
    );
  }

  if (mode === 'sketch') {
    return <ExplodedMeshAutoSplitter root={loadedGroup} />;
  }

  return <primitive object={loadedGroup} />;
}
