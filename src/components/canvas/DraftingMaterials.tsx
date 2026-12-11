import { useMemo } from 'react';
import { Edges } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  type FinishType,
  type PaintablePartId,
  useStudioStore,
} from '../../store/useStudioStore';
import { PAPER_COLOR_HEX, TechnicalInkEdges } from './TechnicalLineArt';

let cachedCarbonTex: THREE.CanvasTexture | null = null;
let cachedBrushedTex: THREE.CanvasTexture | null = null;
let cachedFlakeNormalTex: THREE.CanvasTexture | null = null;

/**
 * 2x2 Carbon Twill procedural weave texture.
 */
function getCarbonTexture(): THREE.CanvasTexture {
  if (cachedCarbonTex) return cachedCarbonTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c0f15';
  ctx.fillRect(0, 0, 64, 64);

  const cell = 8;
  for (let y = 0; y < 64; y += cell) {
    for (let x = 0; x < 64; x += cell) {
      const phase = ((x / cell + y / cell) % 4 + 4) % 4;
      ctx.fillStyle = phase < 2 ? '#1e2634' : '#090c11';
      ctx.fillRect(x, y, cell, cell);
      ctx.fillStyle = phase < 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 1, y + 1, cell - 2, cell / 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCarbonTex = tex;
  return tex;
}

/**
 * Procedural metallic flake tangent-space normal map for automotive clearcoat paint.
 */
function getFlakeNormalMap(): THREE.CanvasTexture {
  if (cachedFlakeNormalTex) return cachedFlakeNormalTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    // Deterministic hash-like sparkle perturbation around (128, 128, 255)
    const idx = i / 4;
    const rx = Math.sin(idx * 12.9898) * 43758.5453;
    const ry = Math.sin(idx * 78.233) * 23421.631;
    const fx = rx - Math.floor(rx);
    const fy = ry - Math.floor(ry);
    img.data[i] = Math.round(114 + fx * 28);
    img.data[i + 1] = Math.round(114 + fy * 28);
    img.data[i + 2] = 248;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  cachedFlakeNormalTex = tex;
  return tex;
}

function getBrushedTexture(): THREE.CanvasTexture {
  if (cachedBrushedTex) return cachedBrushedTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y++) {
    const shade = 190 + ((y * 37) % 42);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  cachedBrushedTex = tex;
  return tex;
}

function getPbrProps(finish: FinishType) {
  switch (finish) {
    case 'gloss':
      return {
        metalness: 0.16,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        anisotropy: 0,
      };
    case 'metallic':
      return {
        metalness: 0.86,
        roughness: 0.19,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        anisotropy: 0.15,
      };
    case 'matte':
      return {
        metalness: 0.06,
        roughness: 0.78,
        clearcoat: 0.06,
        clearcoatRoughness: 0.6,
        anisotropy: 0,
      };
    case 'carbon':
      return {
        metalness: 0.32,
        roughness: 0.25,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        anisotropy: 0.72,
      };
    case 'brushed':
      return {
        metalness: 0.92,
        roughness: 0.28,
        clearcoat: 0.15,
        clearcoatRoughness: 0.25,
        anisotropy: 0.85,
      };
  }
}

interface CadMaterialProps {
  partId?: PaintablePartId;
  overrideColor?: string;
  overrideFinish?: FinishType;
  xrayAlpha?: number;
  edgeThreshold?: number;
  doubleSide?: boolean;
  emissiveColor?: string;
  emissiveIntensity?: number;
  cfdVertexColors?: boolean;
  glass?: boolean;
}

export function CadMaterial({
  partId,
  overrideColor,
  overrideFinish,
  xrayAlpha,
  edgeThreshold = 30,
  doubleSide = false,
  emissiveColor,
  emissiveIntensity = 0,
  cfdVertexColors = false,
  glass = false,
}: CadMaterialProps) {
  const mode = useStudioStore((s) => s.mode);
  const paint = useStudioStore((s) => s.paint);
  const selectedPart = useStudioStore((s) => s.selectedPart);
  const showCfdHeatmap = useStudioStore((s) => s.showCfdHeatmap);

  const isSketch = mode === 'sketch';
  const appearance = partId ? paint[partId] : undefined;
  const color = overrideColor ?? appearance?.color ?? '#e2e8f0';
  const finish = overrideFinish ?? appearance?.finish ?? 'metallic';
  const pbr = useMemo(() => getPbrProps(finish), [finish]);

  const carbonMap = useMemo(
    () => (finish === 'carbon' && !isSketch ? getCarbonTexture() : null),
    [finish, isSketch]
  );
  const brushedMap = useMemo(
    () => (finish === 'brushed' && !isSketch ? getBrushedTexture() : null),
    [finish, isSketch]
  );
  const flakeNormal = useMemo(
    () => (finish === 'metallic' && !isSketch ? getFlakeNormalMap() : null),
    [finish, isSketch]
  );

  const isHighlighted = mode === 'paint' && partId && selectedPart === partId;
  const side = doubleSide ? THREE.DoubleSide : THREE.FrontSide;
  const isTransparent = xrayAlpha !== undefined && xrayAlpha < 0.99;

  if (isSketch) {
    return (
      <>
        <meshBasicMaterial
          key="sketch-paper-fill"
          color={PAPER_COLOR_HEX}
          transparent={isTransparent}
          opacity={xrayAlpha ?? 1}
          depthWrite={!isTransparent}
          polygonOffset
          polygonOffsetFactor={2}
          polygonOffsetUnits={2}
          side={side}
        />
        <TechnicalInkEdges
          creaseAngle={edgeThreshold}
          baseOpacity={isTransparent ? 0.45 : 1}
          silhouetteHull={!isTransparent && !doubleSide}
        />
      </>
    );
  }

  if (mode === 'windtunnel' && showCfdHeatmap && cfdVertexColors) {
    return (
      <meshStandardMaterial
        key="cfd-heatmap"
        vertexColors
        color="#ffffff"
        metalness={0.1}
        roughness={0.42}
        transparent={isTransparent}
        opacity={xrayAlpha ?? 1}
        side={side}
      />
    );
  }

  if (glass && !isTransparent) {
    return (
      <meshPhysicalMaterial
        key="canopy-glass"
        color="#93c5fd"
        transparent
        opacity={0.36}
        depthWrite={false}
        roughness={0.04}
        metalness={0.18}
        ior={1.5}
        reflectivity={0.95}
        clearcoat={1}
        clearcoatRoughness={0.02}
        side={side}
      />
    );
  }

  const isHighEmissive = Boolean(emissiveColor && emissiveIntensity > 1.0);

  return (
    <>
      <meshPhysicalMaterial
        key={`pbr-${finish}-${isHighEmissive ? 'bloom' : 'std'}`}
        color={finish === 'carbon' ? '#ffffff' : color}
        map={carbonMap ?? brushedMap ?? undefined}
        bumpMap={carbonMap ?? brushedMap ?? undefined}
        bumpScale={carbonMap ? 0.004 : brushedMap ? 0.002 : 0}
        normalMap={flakeNormal ?? undefined}
        normalScale={flakeNormal ? new THREE.Vector2(0.055, 0.055) : undefined}
        metalness={pbr.metalness}
        roughness={pbr.roughness}
        clearcoat={pbr.clearcoat}
        clearcoatRoughness={pbr.clearcoatRoughness}
        anisotropy={0}
        emissive={emissiveColor ?? (isHighlighted ? color : '#000000')}
        emissiveIntensity={emissiveColor ? emissiveIntensity : isHighlighted ? 0.2 : 0}
        toneMapped={!isHighEmissive}
        transparent={isTransparent}
        opacity={xrayAlpha ?? 1}
        depthWrite={!isTransparent}
        side={side}
      />
      {isHighlighted && <Edges threshold={28} color="#ffffff" />}
    </>
  );
}

export function usePartSelectHandler(partId: PaintablePartId) {
  const mode = useStudioStore((s) => s.mode);
  const setSelectedPart = useStudioStore((s) => s.setSelectedPart);

  return (e: ThreeEvent<MouseEvent>) => {
    if (mode !== 'paint') return;
    e.stopPropagation();
    setSelectedPart(partId);
  };
}
