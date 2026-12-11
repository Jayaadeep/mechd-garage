import type * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';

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

export function exportSceneToStl(scene: THREE.Scene, filename = 'mechora-model.stl') {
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

export function exportSceneToGltf(scene: THREE.Scene, filename = 'mechora-model.glb') {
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
