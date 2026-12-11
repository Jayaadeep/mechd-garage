import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { BRAND } from '../brand';
import { getCachedEdgePositions, PAPER_COLOR_HEX } from '../components/canvas/TechnicalLineArt';

export interface ViewportCaptureHandle {
  scene: THREE.Scene;
  camera: THREE.Camera;
  gl: THREE.WebGLRenderer;
}

export interface SketchExportMeta {
  projectName: string;
  assemblyTitle: string;
  subtitle: string;
  dimsLine: string;
  puLine: string;
  aeroLine: string;
  totalMassKg: number;
  parts: Array<{ label: string; color: string; massKg: number; pct: number }>;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportSceneToStl(scene: THREE.Scene, filename = `${BRAND.exportPrefix}-model.stl`) {
  const exporter = new STLExporter();
  const stlView = exporter.parse(scene, { binary: true });
  const bytes = new Uint8Array(
    stlView.buffer,
    stlView.byteOffset,
    stlView.byteLength
  ).slice();
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  triggerDownload(blob, filename);
}

export function exportSceneToGltf(scene: THREE.Scene, filename = `${BRAND.exportPrefix}-model.glb`) {
  const exporter = new GLTFExporter();
  exporter.parse(
    scene,
    (result) => {
      if (result instanceof ArrayBuffer) {
        triggerDownload(new Blob([result], { type: 'model/gltf-binary' }), filename);
      } else {
        const json = JSON.stringify(result, null, 2);
        triggerDownload(
          new Blob([json], { type: 'application/json' }),
          filename.replace(/\.glb$/, '.gltf')
        );
      }
    },
    (error) => {
      console.error('GLTF export failed:', error);
    },
    { binary: true }
  );
}

/**
 * True vector SVG exporter: projects cached 28° BufferGeometry edges using the live
 * world matrices (respecting current Explode positions) and active Three.js Camera.
 */
export function exportSketchToSvg(
  handle: ViewportCaptureHandle,
  meta: SketchExportMeta,
  filename = `${BRAND.exportPrefix}-technical-sketch.svg`
) {
  const { scene, camera } = handle;
  const width = 1600;
  const height = 900;

  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  interface ProjectedEdge {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    depth: number;
  }
  const projected: ProjectedEdge[] = [];

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
    // Skip fullscreen grids, hatch planes, shader outlines, or large backdrop planes
    if (mesh.name === 'SketchFloor' || mesh.geometry instanceof THREE.PlaneGeometry) return;
    const mat = mesh.material as THREE.Material | THREE.Material[];
    if (!Array.isArray(mat) && mat && mat.type === 'ShaderMaterial') return;
    if (!Array.isArray(mat) && mat && (mat as THREE.MeshBasicMaterial).side === THREE.BackSide) return;

    const edgeArr = getCachedEdgePositions(mesh.geometry, 28);
    if (edgeArr.length < 6) return;

    const mw = mesh.matrixWorld;
    // Sample decimation guard only if an imported dense mesh exceeds 80k segments
    const step = edgeArr.length > 240000 ? 12 : 6;

    for (let i = 0; i + 5 < edgeArr.length; i += step) {
      vA.set(edgeArr[i], edgeArr[i + 1], edgeArr[i + 2]).applyMatrix4(mw).project(camera);
      vB.set(edgeArr[i + 3], edgeArr[i + 4], edgeArr[i + 5]).applyMatrix4(mw).project(camera);

      if (
        !Number.isFinite(vA.x) ||
        !Number.isFinite(vA.y) ||
        !Number.isFinite(vB.x) ||
        !Number.isFinite(vB.y) ||
        vA.z < -1 ||
        vA.z > 1 ||
        vB.z < -1 ||
        vB.z > 1
      ) {
        continue;
      }

      const x1 = (vA.x * 0.5 + 0.5) * width;
      const y1 = (-vA.y * 0.5 + 0.5) * height;
      const x2 = (vB.x * 0.5 + 0.5) * width;
      const y2 = (-vB.y * 0.5 + 0.5) * height;

      if ((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2) < 0.25) continue;
      if (Math.max(x1, x2) < -50 || Math.min(x1, x2) > width + 50) continue;
      if (Math.max(y1, y2) < -50 || Math.min(y1, y2) > height + 50) continue;

      projected.push({ x1, y1, x2, y2, depth: (vA.z + vB.z) * 0.5 });
    }
  });

  projected.sort((a, b) => b.depth - a.depth);

  const linesMarkup = projected
    .map(
      (l) =>
        `<line x1="${l.x1.toFixed(1)}" y1="${l.y1.toFixed(1)}" x2="${l.x2.toFixed(
          1
        )}" y2="${l.y2.toFixed(1)}"/>`
    )
    .join('\n    ');

  const dateStr = new Date().toISOString().slice(0, 10);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="${PAPER_COLOR_HEX}"/>
  <rect x="24" y="24" width="${width - 48}" height="${height - 48}" fill="none" stroke="#2C2825" stroke-opacity="0.28" stroke-width="1"/>
  <g stroke="#2C2825" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" fill="none">
    ${linesMarkup}
  </g>
  <g font-family="Sora, Inter, system-ui, sans-serif" fill="#2C2825">
    <text x="52" y="84" font-size="34" font-weight="700" letter-spacing="-1">${escapeXml(meta.assemblyTitle)}</text>
    <text x="52" y="114" font-size="14" fill="#5C5650">${escapeXml(meta.subtitle)}</text>
  </g>
  <g transform="translate(${width - 390}, ${height - 156})">
    <rect width="342" height="108" rx="12" fill="#222120"/>
    <text x="18" y="28" font-family="Sora, Inter, sans-serif" font-size="13" font-weight="600" fill="#F6F4F2">${escapeXml(BRAND.name)} · ${escapeXml(meta.projectName)} · SPEC SHEET</text>
    <text x="18" y="48" font-family="JetBrains Mono, monospace" font-size="11" fill="#C7C2BC">${escapeXml(meta.dimsLine)}</text>
    <text x="18" y="66" font-family="JetBrains Mono, monospace" font-size="11" fill="#C7C2BC">${escapeXml(meta.puLine)}</text>
    <text x="18" y="84" font-family="JetBrains Mono, monospace" font-size="11" fill="#C7C2BC">${escapeXml(meta.aeroLine)}</text>
    <text x="324" y="28" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="11" fill="#9A948E">${dateStr}</text>
  </g>
</svg>`;

  triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
}

/**
 * 4K (3840x2160) high-resolution PNG snapshot of the live 3D viewport,
 * with optional transparent background or warm drafting paper fill.
 */
export function exportViewportPng4k(
  handle: ViewportCaptureHandle,
  options: { transparent?: boolean; filename?: string } = {}
) {
  const { gl, scene, camera } = handle;
  const transparent = Boolean(options.transparent);
  const filename =
    options.filename ??
    (transparent ? `${BRAND.exportPrefix}-sketch-4k-transparent.png` : `${BRAND.exportPrefix}-sketch-4k.png`);

  const prevSize = new THREE.Vector2();
  gl.getSize(prevSize);
  const prevDpr = gl.getPixelRatio();
  const prevBg = scene.background;
  const prevAlpha = gl.getClearAlpha();

  try {
    gl.setPixelRatio(1);
    gl.setSize(3840, 2160, false);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = 3840 / 2160;
      camera.updateProjectionMatrix();
    }

    if (transparent) {
      scene.background = null;
      gl.setClearAlpha(0);
    }

    gl.render(scene, camera);
    const dataUrl = gl.domElement.toDataURL('image/png');
    const byteStr = atob(dataUrl.split(',')[1]);
    const buf = new Uint8Array(byteStr.length);
    for (let i = 0; i < byteStr.length; i++) buf[i] = byteStr.charCodeAt(i);
    triggerDownload(new Blob([buf], { type: 'image/png' }), filename);
  } finally {
    scene.background = prevBg;
    gl.setClearAlpha(prevAlpha);
    gl.setPixelRatio(prevDpr);
    gl.setSize(prevSize.x, prevSize.y, false);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = prevSize.x / Math.max(1, prevSize.y);
      camera.updateProjectionMatrix();
    }
    gl.render(scene, camera);
  }
}

/**
 * Zero-dependency client-side PDF engineering sheet generator (A3 Landscape 1190x842 pt)
 * embedding the 3D technical line render + title block + mass breakdown table.
 */
export function exportSketchPdfSheet(
  handle: ViewportCaptureHandle,
  meta: SketchExportMeta,
  filename = `${BRAND.exportPrefix}-spec-sheet.pdf`
) {
  const { gl, scene, camera } = handle;

  // Render crisp 2380x1400 capture onto composite 2D sheet canvas
  const prevSize = new THREE.Vector2();
  gl.getSize(prevSize);
  const prevDpr = gl.getPixelRatio();

  const sheetW = 2380;
  const sheetH = 1684;
  const sheet = document.createElement('canvas');
  sheet.width = sheetW;
  sheet.height = sheetH;
  const ctx = sheet.getContext('2d');
  if (!ctx) return;

  try {
    ctx.fillStyle = PAPER_COLOR_HEX;
    ctx.fillRect(0, 0, sheetW, sheetH);

    gl.setPixelRatio(1);
    gl.setSize(2240, 1260, false);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = 2240 / 1260;
      camera.updateProjectionMatrix();
    }
    gl.render(scene, camera);
    ctx.drawImage(gl.domElement, 70, 140, 2240, 1260);
  } finally {
    gl.setPixelRatio(prevDpr);
    gl.setSize(prevSize.x, prevSize.y, false);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = prevSize.x / Math.max(1, prevSize.y);
      camera.updateProjectionMatrix();
    }
    gl.render(scene, camera);
  }

  // Border & Editorial Header
  ctx.strokeStyle = 'rgba(74,71,68,0.38)';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, sheetW - 96, sheetH - 96);

  ctx.fillStyle = '#2A2826';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(meta.assemblyTitle, 84, 122);
  ctx.fillStyle = '#4A4744';
  ctx.font = '24px sans-serif';
  ctx.fillText(meta.subtitle, 84, 164);

  // Corner Title Block & Mass Summary Band
  ctx.fillStyle = '#222120';
  ctx.fillRect(70, sheetH - 252, sheetW - 140, 180);

  ctx.fillStyle = '#F3F6FA';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`${BRAND.name.toUpperCase()} · ${meta.projectName.toUpperCase()} — SPEC SHEET`, 104, sheetH - 196);

  ctx.fillStyle = '#C7C2BC';
  ctx.font = '21px monospace';
  ctx.fillText(meta.dimsLine, 104, sheetH - 154);
  ctx.fillText(meta.puLine, 104, sheetH - 122);
  ctx.fillText(`${meta.aeroLine}  |  TOTAL MASS: ${meta.totalMassKg} kg`, 104, sheetH - 90);

  // Segmented bar + top 6 part shares on right side of block
  const barX = 1320;
  const barY = sheetH - 210;
  const barW = 940;
  ctx.fillStyle = '#F3F6FA';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`Mass breakdown (${meta.totalMassKg.toLocaleString()} kg)`, barX, barY - 14);

  let curX = barX;
  for (const p of meta.parts) {
    const segW = Math.max(4, (p.pct / 100) * barW);
    ctx.fillStyle = p.color;
    ctx.fillRect(curX, barY, segW, 18);
    curX += segW;
  }

  ctx.font = '19px monospace';
  meta.parts.slice(0, 8).forEach((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const lx = barX + col * 470;
    const ly = barY + 52 + row * 28;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(lx + 6, ly - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E5E1DC';
    ctx.fillText(`${p.label.slice(0, 22)} · ${p.massKg} kg (${p.pct.toFixed(0)}%)`, lx + 20, ly);
  });

  // Encode sheet as JPEG & wrap in valid single-page PDF 1.4
  const jpgUrl = sheet.toDataURL('image/jpeg', 0.92);
  const jpgBinStr = atob(jpgUrl.split(',')[1]);
  const jpgBytes = new Uint8Array(jpgBinStr.length);
  for (let i = 0; i < jpgBinStr.length; i++) jpgBytes[i] = jpgBinStr.charCodeAt(i);

  const pageW = 1190; // A3 Landscape pt
  const pageH = 842;
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    cursor += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    cursor += b.length;
  };

  pushStr('%PDF-1.4\n');
  offsets.push(cursor);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets.push(cursor);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${sheetW} /Height ${sheetH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >>\nstream\n`
  );
  pushBytes(jpgBytes);
  pushStr('\nendstream\nendobj\n');

  offsets.push(cursor);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefPos = cursor;
  pushStr(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const pdf = new Uint8Array(totalLen);
  let ptr = 0;
  for (const c of chunks) {
    pdf.set(c, ptr);
    ptr += c.length;
  }

  triggerDownload(new Blob([pdf], { type: 'application/pdf' }), filename);
}
