import { useMemo } from 'react';
import * as THREE from 'three';
import { ExplodedPart, TechnicalInkEdges } from '../canvas/TechnicalLineArt';
import { PAPER_COLOR_HEX } from '../canvas/TechnicalLineArt';
import { useStudioStore } from '../../store/useStudioStore';

interface SplitPartItem {
  id: string;
  mesh: THREE.Mesh;
  explodeVector: [number, number, number];
  anchorOffset: [number, number, number];
  stagger: [number, number];
}

function snapToMainAxis(vec: THREE.Vector3): [number, number, number] {
  const ax = Math.abs(vec.x);
  const ay = Math.abs(vec.y);
  const az = Math.abs(vec.z);
  const mag = Math.max(0.38, Math.min(1.85, vec.length() * 1.15));
  if (ax >= ay && ax >= az) {
    return [Math.sign(vec.x || 1) * mag, 0, 0];
  }
  if (ay >= ax && ay >= az) {
    return [0, Math.sign(vec.y || 1) * mag, 0];
  }
  return [0, 0, Math.sign(vec.z || 1) * mag];
}

/**
 * Auto-splits any generic / external GLB / uploaded mesh group lacking mapped ExplodedPart IDs:
 * computes each mesh's centroid relative to the assembly bounding-box center, snaps explode vectors
 * to orthogonal engineering axes with collision-free spacing, and supports student renaming.
 */
export function ExplodedMeshAutoSplitter({ root }: { root: THREE.Object3D }) {
  const customPartNames = useStudioStore((s) => s.customPartNames);

  const parts = useMemo<SplitPartItem[]>(() => {
    const box = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    box.getCenter(center);

    const items: SplitPartItem[] = [];
    let idx = 0;
    const axisCounts = new Map<string, number>();

    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !m.geometry) return;
      idx++;
      const mBox = new THREE.Box3().setFromObject(m);
      const mCenter = new THREE.Vector3();
      mBox.getCenter(mCenter);
      const rel = mCenter.clone().sub(center);
      const snapped = snapToMainAxis(rel);
      const axisKey = `${Math.sign(snapped[0])}_${Math.sign(snapped[1])}_${Math.sign(snapped[2])}`;
      const lane = axisCounts.get(axisKey) ?? 0;
      axisCounts.set(axisKey, lane + 1);

      const stepMul = 1 + lane * 0.28;
      const cleanName = m.name?.trim() || `Part ${idx}`;
      const id = customPartNames[m.uuid] ? m.uuid : `auto_${idx}_${cleanName.replace(/[^a-zA-Z0-9]+/g, '_')}`;

      items.push({
        id,
        mesh: m,
        explodeVector: [snapped[0] * stepMul, snapped[1] * stepMul, snapped[2] * stepMul],
        anchorOffset: [mCenter.x, mCenter.y, mCenter.z],
        stagger: [Math.min(0.45, lane * 0.08), Math.min(1, 0.55 + lane * 0.1)],
      });
    });

    return items;
  }, [root, customPartNames]);

  return (
    <group name="AutoSplitAssembly">
      {parts.map((p) => (
        <ExplodedPart
          key={p.id}
          partId={p.id}
          explodeVector={p.explodeVector}
          stagger={p.stagger}
          anchorOffset={p.anchorOffset}
        >
          <mesh
            geometry={p.mesh.geometry}
            position={p.mesh.position}
            rotation={p.mesh.rotation}
            scale={p.mesh.scale}
          >
            <meshBasicMaterial
              color={PAPER_COLOR_HEX}
              polygonOffset
              polygonOffsetFactor={2}
              polygonOffsetUnits={2}
            />
            <TechnicalInkEdges creaseAngle={28} />
          </mesh>
        </ExplodedPart>
      ))}
    </group>
  );
}
