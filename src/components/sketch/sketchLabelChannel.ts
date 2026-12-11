export interface ProjectedAnchor {
  id: string;
  x: number;
  y: number;
  ndcZ: number;
  distance: number;
  visible: boolean;
}

type Listener = (anchors: ProjectedAnchor[], width: number, height: number) => void;

const listeners = new Set<Listener>();

export function subscribeProjectedAnchors(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emitProjectedAnchors(anchors: ProjectedAnchor[], width: number, height: number) {
  listeners.forEach((fn) => fn(anchors, width, height));
}
