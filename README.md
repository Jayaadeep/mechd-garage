# MechD

**Design - Dynamics - Dyno** — Browser-based 3D mechanical engineering platform for students featuring Parametric Sketch CAD, PBR Paint & Livery, Live Slider-Crank Dyno Testing, 300+ km/h Aerodynamic Wind Tunnel Simulation, Real Vehicle/Engine Catalog, and Problem Lab—running 100% client-side with zero paid cloud dependencies.

## Quick Start

```bash
npm install
npm run dev
```

Build production bundle:

```bash
npm run build
```

## Optional Environment Variables (`.env`)

MechD runs completely offline with `localStorage` auth and IndexedDB project persistence by default. To enable free-tier Supabase Auth, create `.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## Hybrid `forge-arc.glb` Replacement Pipeline

By default, MechD renders the procedural **FORGE ARC** hypercar (`src/components/models/forgeArcGeometry.ts` + `AeroVehicle.tsx`). If you author a custom Draco-compressed Blender model, place it at:

```text
public/models/forge-arc.glb
```

MechD automatically detects `/models/forge-arc.glb` and binds studio sliders to the following **morph target** or **named node** identifiers:

| Slider | Morph Target / Node Name | Value Mapping |
| :--- | :--- | :--- |
| Nose Wedge (`0.25..0.65`) | `nose_wedge` | Normalized `0..1` morph influence |
| Cabin Rake (`0.25..0.75`) | `cabin_rake` | Normalized `0..1` morph influence |
| Fastback Taper (`0.25..0.85`) | `fastback_taper` | Normalized `0..1` morph influence |
| Ride Height (`60..160 mm`) | `ride_height` | Morph `0..1` or node `position.y` (m) |
| Rear Wing Angle (`0..22°`) | `wing_angle` | Morph `0..1` or node `rotation.x` (rad) |

## Quality & Performance Notes

- **Adaptive DPR**: `Viewport3D` uses Drei's `<PerformanceMonitor>` to scale DPR between `1.0` and `2.0` automatically to sustain 60 FPS.
- **Instancing & Disposal**: Forged 10-spoke wheels and hub pins use `THREE.InstancedMesh`; spline-lofted `BufferGeometry` instances are explicitly disposed on parametric updates and unmount.
- **Physics Worker**: `src/simulation/simWorker.ts` runs at `120 Hz` off the React main thread, keeping `engineMath.ts` and `aeroSolver.ts` deterministic.
