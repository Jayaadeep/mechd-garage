import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import {
  getStaggeredExplodeFactor,
  sketchAnchorWorldMap,
} from '../sketch/explodedCatalog';
import { useStudioStore } from '../../store/useStudioStore';

export const PAPER_COLOR_HEX = '#DFD9D4';
export const INK_COLOR_HEX = '#2C2825';

/**
 * Context providing the active Sketch ExplodedPart ID to child meshes & materials
 * so click-to-focus dimming works cleanly at any nesting depth.
 */
export const SketchPartContext = createContext<string | null>(null);

// Shared WeakMap edge cache so EdgesGeometry never recalculates across frames
const edgePositionsCache = new WeakMap<THREE.BufferGeometry, Map<number, Float32Array>>();
const smoothNormalsCache = new WeakMap<THREE.BufferGeometry, THREE.BufferAttribute>();

// Global clock tracker for the Sketch line-draw reveal animation
let revealNonceObserved = -1;
let revealStartMs = 0;

export function getSketchRevealProgress(): number {
  const nonce = useStudioStore.getState().sketchDrawNonce;
  if (nonce !== revealNonceObserved) {
    revealNonceObserved = nonce;
    revealStartMs = performance.now();
  }
  const elapsed = (performance.now() - revealStartMs) / 900;
  if (elapsed >= 1) return 1;
  if (elapsed <= 0) return 0;
  return 1 - Math.pow(1 - elapsed, 3);
}

/**
 * Computes and caches line-segment vertex positions from BufferGeometry at a given crease angle.
 */
export function getCachedEdgePositions(
  geometry: THREE.BufferGeometry,
  thresholdAngle: number
): Float32Array {
  let angleMap = edgePositionsCache.get(geometry);
  if (!angleMap) {
    angleMap = new Map();
    edgePositionsCache.set(geometry, angleMap);
  }
  const existing = angleMap.get(thresholdAngle);
  if (existing) return existing;

  const edges = new THREE.EdgesGeometry(geometry, thresholdAngle);
  const posAttr = edges.getAttribute('position');
  const arr =
    posAttr && posAttr.array instanceof Float32Array
      ? new Float32Array(posAttr.array)
      : new Float32Array(0);
  edges.dispose();
  angleMap.set(thresholdAngle, arr);
  return arr;
}

/**
 * Computes vertex-averaged smooth normals keyed by quantized spatial position
 * so sharp-edge geometries (boxes, brackets, prisms) get crack-free silhouette outlines.
 */
function getSmoothNormalAttribute(geometry: THREE.BufferGeometry): THREE.BufferAttribute {
  const cached = smoothNormalsCache.get(geometry);
  if (cached) return cached;

  if (!geometry.getAttribute('normal')) {
    geometry.computeVertexNormals();
  }
  const pos = geometry.getAttribute('position');
  const norm = geometry.getAttribute('normal');
  const accum = new Map<string, THREE.Vector3>();

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)}_${Math.round(pos.getY(i) * 2000)}_${Math.round(
      pos.getZ(i) * 2000
    )}`;
    let sum = accum.get(key);
    if (!sum) {
      sum = new THREE.Vector3();
      accum.set(key, sum);
    }
    sum.x += norm.getX(i);
    sum.y += norm.getY(i);
    sum.z += norm.getZ(i);
  }

  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)}_${Math.round(pos.getY(i) * 2000)}_${Math.round(
      pos.getZ(i) * 2000
    )}`;
    const sum = accum.get(key)!;
    const len = sum.length() || 1;
    out[i * 3] = sum.x / len;
    out[i * 3 + 1] = sum.y / len;
    out[i * 3 + 2] = sum.z / len;
  }
  const attr = new THREE.BufferAttribute(out, 3);
  smoothNormalsCache.set(geometry, attr);
  return attr;
}

function createLineSegmentObject(
  positions: Float32Array,
  linewidth: number,
  opacity: number,
  options: {
    dashed?: boolean;
    dashSize?: number;
    gapSize?: number;
    depthFunc?: THREE.DepthModes;
    color?: string;
  } = {}
): { obj: LineSegments2; geo: LineSegmentsGeometry; mat: LineMaterial } | null {
  if (positions.length < 6) return null;
  const geo = new LineSegmentsGeometry();
  geo.setPositions(positions);
  const mat = new LineMaterial({
    color: new THREE.Color(options.color ?? INK_COLOR_HEX).getHex(),
    linewidth,
    transparent: true,
    opacity,
    dashed: Boolean(options.dashed),
    dashSize: options.dashSize ?? 0.05,
    gapSize: options.gapSize ?? 0.04,
    depthTest: true,
    depthWrite: false,
  });
  if (options.depthFunc !== undefined) {
    mat.depthFunc = options.depthFunc;
  }
  mat.resolution.set(window.innerWidth || 1440, window.innerHeight || 900);
  const obj = new LineSegments2(geo, mat);
  if (options.dashed) {
    obj.computeLineDistances();
  }
  obj.renderOrder = options.depthFunc === THREE.GreaterDepth ? 1 : 4;
  return { obj, geo, mat };
}

/**
 * Renders hierarchical constant-pixel-width technical line art (`LineSegments2` + `LineMaterial`)
 * for its parent `<mesh>`, plus an optional backface screen-space outer contour and occluded hidden-line pass.
 */
export function TechnicalInkEdges({
  creaseAngle = 28,
  detailAngle = 14,
  silhouetteHull = true,
  baseOpacity = 1,
}: {
  creaseAngle?: number;
  detailAngle?: number;
  silhouetteHull?: boolean;
  baseOpacity?: number;
}) {
  const partId = useContext(SketchPartContext);
  const showHiddenLines = useStudioStore((s) => s.showHiddenLines);
  const { size, viewport } = useThree();
  const anchorRef = useRef<THREE.Group>(null);
  const [parentMesh, setParentMesh] = useState<THREE.Mesh | null>(null);

  useEffect(() => {
    const parent = anchorRef.current?.parent;
    if (parent && (parent as THREE.Mesh).isMesh) {
      setParentMesh(parent as THREE.Mesh);
    }
  }, []);

  const targetGeo = parentMesh?.geometry ?? null;

  // Build cached hierarchical LineSegments2 objects once per geometry
  const layers = useMemo(() => {
    if (!targetGeo) return null;
    const creasePos = getCachedEdgePositions(targetGeo, creaseAngle);
    const heavyPos = getCachedEdgePositions(targetGeo, 46);
    const detailPos = getCachedEdgePositions(targetGeo, detailAngle);

    const heavy = createLineSegmentObject(heavyPos, 1.6, 0.96, { dashed: true, dashSize: 20, gapSize: 0 });
    const crease = createLineSegmentObject(creasePos, 1.0, 0.88, { dashed: true, dashSize: 20, gapSize: 0 });
    const detail =
      detailPos.length > creasePos.length && detailPos.length <= 45000
        ? createLineSegmentObject(detailPos, 0.6, 0.36, { dashed: true, dashSize: 20, gapSize: 0 })
        : null;
    const hidden = createLineSegmentObject(creasePos, 0.8, 0.25, {
      dashed: true,
      dashSize: 0.045,
      gapSize: 0.035,
      depthFunc: THREE.GreaterDepth,
    });

    // Smooth backface silhouette shader mesh for curved geometries (wing aerofoils, lofted body, tires, pistons)
    let hullGeo: THREE.BufferGeometry | null = null;
    let hullMat: THREE.ShaderMaterial | null = null;
    if (silhouetteHull && targetGeo.getAttribute('position')) {
      hullGeo = targetGeo.clone();
      hullGeo.setAttribute('aSmoothNormal', getSmoothNormalAttribute(targetGeo));
      hullMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(INK_COLOR_HEX) },
          uOpacity: { value: 0.92 },
          uLineWidthPx: { value: 1.5 },
          uResolution: { value: new THREE.Vector2(size.width * viewport.dpr, size.height * viewport.dpr) },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aSmoothNormal;
          uniform float uLineWidthPx;
          uniform vec2 uResolution;
          void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vec4 clipPos = projectionMatrix * mvPos;
            vec3 clipNormal = mat3(projectionMatrix) * normalize(normalMatrix * aSmoothNormal);
            vec2 offset = normalize(clipNormal.xy + vec2(1e-5)) * (uLineWidthPx * 2.0 / max(uResolution, vec2(1.0))) * clipPos.w;
            clipPos.xy += offset;
            gl_Position = clipPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          void main() {
            gl_FragColor = vec4(uColor, uOpacity);
          }
        `,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
      });
    }

    return { heavy, crease, detail, hidden, hullGeo, hullMat };
  }, [targetGeo, creaseAngle, detailAngle, silhouetteHull]);

  useEffect(() => {
    return () => {
      layers?.heavy?.geo.dispose();
      layers?.heavy?.mat.dispose();
      layers?.crease?.geo.dispose();
      layers?.crease?.mat.dispose();
      layers?.detail?.geo.dispose();
      layers?.detail?.mat.dispose();
      layers?.hidden?.geo.dispose();
      layers?.hidden?.mat.dispose();
      layers?.hullGeo?.dispose();
      layers?.hullMat?.dispose();
    };
  }, [layers]);

  // Sync pixel resolution when canvas resizes
  useEffect(() => {
    if (!layers) return;
    const rw = Math.max(1, size.width);
    const rh = Math.max(1, size.height);
    layers.heavy?.mat.resolution.set(rw, rh);
    layers.crease?.mat.resolution.set(rw, rh);
    layers.detail?.mat.resolution.set(rw, rh);
    layers.hidden?.mat.resolution.set(rw, rh);
    layers.hullMat?.uniforms.uResolution.value.set(rw * viewport.dpr, rh * viewport.dpr);
  }, [layers, size.width, size.height, viewport.dpr]);

  useFrame(() => {
    if (!layers) return;
    const state = useStudioStore.getState();
    const focused = state.sketchFocusedPart;
    const hovered = state.sketchHoveredPart;
    const focusFactor = focused
      ? focused === partId
        ? 1.0
        : 0.15
      : hovered && hovered === partId
        ? 1.0
        : 1.0;
    const highlightBoost = hovered === partId || focused === partId ? 1.12 : 1.0;

    const reveal = getSketchRevealProgress();
    const dashWin = 0.75;

    const applyReveal = (mat: LineMaterial, alpha: number) => {
      mat.opacity = Math.min(1, alpha * baseOpacity * focusFactor * (0.15 + 0.85 * reveal));
      if (reveal < 0.995) {
        mat.dashSize = Math.max(0.001, dashWin * reveal);
        mat.gapSize = Math.max(0.0005, dashWin * (1 - reveal));
      } else {
        mat.dashSize = 10000;
        mat.gapSize = 0;
      }
    };

    if (layers.heavy) {
      layers.heavy.mat.linewidth = 1.6 * highlightBoost;
      applyReveal(layers.heavy.mat, 0.96);
    }
    if (layers.crease) {
      layers.crease.mat.linewidth = 1.0 * highlightBoost;
      applyReveal(layers.crease.mat, 0.88);
    }
    if (layers.detail) {
      applyReveal(layers.detail.mat, 0.36);
    }
    if (layers.hidden) {
      layers.hidden.obj.visible = showHiddenLines;
      layers.hidden.mat.opacity = 0.25 * baseOpacity * focusFactor;
    }
    if (layers.hullMat) {
      layers.hullMat.uniforms.uOpacity.value = Math.min(1, 0.9 * baseOpacity * focusFactor * reveal);
      layers.hullMat.uniforms.uLineWidthPx.value = 1.45 * highlightBoost;
    }
  });

  if (!layers) return <group ref={anchorRef} />;

  return (
    <group ref={anchorRef}>
      {layers.hullGeo && layers.hullMat && (
        <mesh geometry={layers.hullGeo} material={layers.hullMat} />
      )}
      {layers.heavy && <primitive object={layers.heavy.obj} />}
      {layers.crease && <primitive object={layers.crease.obj} />}
      {layers.detail && <primitive object={layers.detail.obj} />}
      {layers.hidden && <primitive object={layers.hidden.obj} />}
    </group>
  );
}

/**
 * Staggered ease-out-expo explode container for any assembly sub-part.
 * Reads `explodeProgress` inside useFrame with zero React re-renders,
 * registers its world centroid for depth-scaled labels, and supports click-to-focus.
 */
export function ExplodedPart({
  partId,
  explodeVector,
  stagger = [0, 0.75],
  anchorOffset = [0, 0, 0],
  children,
}: {
  partId: string;
  explodeVector: [number, number, number];
  stagger?: [number, number];
  anchorOffset?: [number, number, number];
  children: ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const worldVec = useMemo(() => new THREE.Vector3(), []);
  const anchorLocal = useMemo(() => new THREE.Vector3(...anchorOffset), [anchorOffset]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const state = useStudioStore.getState();
    const isSketch = state.mode === 'sketch';
    const progress = isSketch ? state.explodeProgress : 0;
    const isSingleFocused = isSketch && progress <= 0.001 && state.sketchFocusedPart === partId;
    const targetFactor =
      progress > 0.0001
        ? getStaggeredExplodeFactor(progress, stagger)
        : isSingleFocused
          ? 0.48
          : 0;

    // Smooth spring-like interpolation when single-clicking a part open/shut
    const targetX = explodeVector[0] * targetFactor;
    const targetY = explodeVector[1] * targetFactor;
    const targetZ = explodeVector[2] * targetFactor;
    const lerpAlpha = Math.min(1, delta * 12);
    grp.position.set(
      THREE.MathUtils.lerp(grp.position.x, targetX, lerpAlpha),
      THREE.MathUtils.lerp(grp.position.y, targetY, lerpAlpha),
      THREE.MathUtils.lerp(grp.position.z, targetZ, lerpAlpha)
    );

    if (isSketch) {
      grp.updateWorldMatrix(true, false);
      worldVec.copy(anchorLocal).applyMatrix4(grp.matrixWorld);
      let entry = sketchAnchorWorldMap.get(partId);
      if (!entry) {
        entry = new THREE.Vector3();
        sketchAnchorWorldMap.set(partId, entry);
      }
      entry.copy(worldVec);
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    const state = useStudioStore.getState();
    if (state.mode !== 'sketch') return;
    e.stopPropagation();
    state.setSketchState({
      sketchFocusedPart: state.sketchFocusedPart === partId ? null : partId,
    });
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const state = useStudioStore.getState();
    if (state.mode !== 'sketch') return;
    e.stopPropagation();
    state.setSketchState({ sketchHoveredPart: partId });
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    const state = useStudioStore.getState();
    if (state.mode !== 'sketch') return;
    if (state.sketchHoveredPart === partId) {
      state.setSketchState({ sketchHoveredPart: null });
    }
    document.body.style.cursor = 'auto';
  };

  return (
    <SketchPartContext.Provider value={partId}>
      <group
        ref={groupRef}
        name={`part_${partId}`}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {children}
      </group>
    </SketchPartContext.Provider>
  );
}

/**
 * Dash-dot axis centerline for rotating shafts, axles, and turbo spindles in Sketch mode.
 */
export function TechnicalCenterline({
  start,
  end,
  visible = true,
  opacity = 0.55,
}: {
  start: [number, number, number];
  end: [number, number, number];
  visible?: boolean;
  opacity?: number;
}) {
  const { size } = useThree();
  const partId = useContext(SketchPartContext);

  const lineBundle = useMemo(() => {
    return createLineSegmentObject(
      new Float32Array([...start, ...end]),
      0.85,
      opacity,
      {
        dashed: true,
        dashSize: 0.14,
        gapSize: 0.055,
        color: '#6E6964',
      }
    );
  }, [start[0], start[1], start[2], end[0], end[1], end[2], opacity]);

  useEffect(() => {
    return () => {
      lineBundle?.geo.dispose();
      lineBundle?.mat.dispose();
    };
  }, [lineBundle]);

  useEffect(() => {
    if (lineBundle) lineBundle.mat.resolution.set(size.width, size.height);
  }, [lineBundle, size.width, size.height]);

  useFrame(() => {
    if (!lineBundle) return;
    const focused = useStudioStore.getState().sketchFocusedPart;
    const focusMul = focused && partId && focused !== partId ? 0.15 : 1;
    lineBundle.mat.opacity = opacity * focusMul * getSketchRevealProgress();
  });

  if (!visible || !lineBundle) return null;
  return <primitive object={lineBundle.obj} />;
}

/**
 * Diagonal section hatching ring/plane for cutaway inspection faces in Sketch mode.
 */
export function TechnicalHatchDisc({
  radius,
  position = [0, 0, 0],
  rotation = [Math.PI / 2, 0, 0],
  spacing = 0.012,
}: {
  radius: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  spacing?: number;
}) {
  const { size } = useThree();
  const bundle = useMemo(() => {
    const pts: number[] = [];
    for (let x = -radius; x <= radius; x += spacing) {
      const span = Math.sqrt(Math.max(0, radius * radius - x * x));
      if (span < 0.004) continue;
      pts.push(x, -span, 0, x, span, 0);
    }
    return createLineSegmentObject(new Float32Array(pts), 0.65, 0.34);
  }, [radius, spacing]);

  useEffect(() => {
    return () => {
      bundle?.geo.dispose();
      bundle?.mat.dispose();
    };
  }, [bundle]);

  useEffect(() => {
    if (bundle) bundle.mat.resolution.set(size.width, size.height);
  }, [bundle, size.width, size.height]);

  if (!bundle) return null;
  return (
    <group position={position} rotation={rotation}>
      <primitive object={bundle.obj} />
    </group>
  );
}
