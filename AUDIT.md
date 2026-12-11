# MechForge 3D — Phase 0 Repository Audit

**Date:** 2026-12-11  
**Target Directory:** `/Users/jayadeep/Documents/mechforge-studio`  
**Stack Audited:** Vite `^6.1.0`, React `^19.0.0`, TypeScript `^5.7.3`, Tailwind CSS `^4.0.0`, `three` `^0.174.0`, `@react-three/fiber` `^9.0.0`, `@react-three/drei` `^10.0.0`, `zustand` `^5.0.3`, `lucide-react` `^0.475.0`.

---

## 1. Architecture & Mode Breakdown

### Entry & Shell
- `index.html` & `src/main.tsx`: Mounts `<StrictMode><App /></StrictMode>` directly into `#root`. There is currently **no routing** (`/` only) and no landing, auth, onboarding, or project dashboard views.
- `src/App.tsx`: Spawns the `simWorker.ts` Web Worker on mount, syncs store configs (`mode`, `simRunning`, `throttle`, `manualRpm`, `dynoAutoSweep`, `engine`, `vehicle`) via `postMessage`, drives `engineAudio` via a Zustand subscription, and renders a 3-pane flexbox workstation (`TopNav` + `BuilderSidebar` + `Viewport3D` + right telemetry dock + `TelemetryBar`).

### How Each Mode Is Built
1. **`01 SKETCH CAD` (`mode === 'sketch'`)**
   - `Viewport3D.tsx`: Switches canvas background to `#F8FAFC`, disables studio `<Environment>` and `<ContactShadows>`, renders flat bright directional/ambient lights and an infinite slate `<Grid>`.
   - `DraftingMaterials.tsx`: Renders opaque or translucent (`xrayAlpha = 0.24`) flat `#ffffff` `meshStandardMaterial` with `<Edges threshold={24} color="#0f172a" />` dark ink lines.
   - `BuilderSidebar.tsx`: Exposes Engine sliders (layout `inline4`/`v6`/`v8`, bore, stroke, V-angle, aspiration, boost, redline) and Aero Bodywork sliders (nose wedge, cabin rake, fastback taper, ride height, rear wing AOA, curb mass).
   - `App.tsx`: Renders a floating `SPEC SHEET // REV-A` HTML card in the top-right corner when `showDimensions` is true.

2. **`02 PAINT & LIVERY` (`mode === 'paint'`)**
   - `useStudioStore.ts`: Defaults `showXray = false` on entry so the vehicle renders solid.
   - `DraftingMaterials.tsx`: Uses `meshPhysicalMaterial` per `PaintablePartId` (`body`, `engineBlock`, `valveCover`, `aeroWing`, `wheels`, `calipers`), generating procedural 64×64 `CanvasTexture`s for `carbon` and `brushed` finishes and highlighting the active part with a white `<Edges>` outline + subtle emissive glow.
   - `BuilderSidebar.tsx`: Provides a 6-part selector grid, 10 color swatches + `<input type="color">`, and 5 finish buttons. No decal/stripe editor, hover outline pass, or comparison slider exists.

3. **`03 PU DYNO` (`mode === 'dyno'`)**
   - `useStudioStore.ts`: Forces `subject = 'engine'` and `showXray = true`.
   - `EngineAssembly.tsx`: Animates crankshaft, crankpins, connecting rods, and pistons via `solveSliderCrank()`, `0.5×` camshafts, spinning flywheel, TDC combustion flame spheres, heated exhaust runners (`emissiveIntensity` scaled by `powerHp`), and spinning turbo compressor wheels. No exploded view, valve motion, intake particles, or section plane exists.
   - `DynoChart.tsx`: Static SVG curve computed from `computeEnginePerformance(engine)` with a moving vertical RPM cursor line.
   - `engineAudio.ts`: Web Audio API synthesizer (`sawtooth` + `triangle` sub + `sine` turbo whistle through a lowpass filter) toggled via `TopNav`.

4. **`04 AERO 300 SIM` (`mode === 'windtunnel'`)**
   - `useStudioStore.ts`: Forces `subject = 'vehicle'` and `showXray = false`.
   - `WindTunnelFX.tsx`: Renders 15 static `<Line>` streamline curves (`3` vertical layers × `5` X-lanes) + `220` instanced `boxGeometry` velocity streak particles + rolling-road ground stripes moving along `-Z` scaled by `speedKmh / 3.6`.
   - `DraftingMaterials.tsx` + `AeroVehicle.tsx`: When `showCfdHeatmap` is toggled, swaps `body` and `canopy` materials to `meshStandardMaterial` (`key="cfd-heatmap"`) using precomputed vertex colors derived from vertex normal `(nz, ny)` dot products.
   - `AeroBalanceWidget.tsx` & `MultiChannelTrace.tsx`: Displays a stylized SVG top-down footprint with a Center-of-Pressure (`CoP`) crosshair, 4 ECU alarm pills, and 4 stacked SVG time-series traces (`V_CAR`, `N_ENG`, `P_OUT`, `F_DRAG`).

---

## 2. Complete Inventory

### Components (`src/components/`)
| File | Responsibility |
| :--- | :--- |
| `canvas/Viewport3D.tsx` | R3F `<Canvas>`, lighting, procedural `<Environment>` lightformers, grids, `<CameraRig>`, scene ref exposure |
| `canvas/DraftingMaterials.tsx` | `<CadMaterial>` mode-switching shader/material wrapper, procedural carbon/brushed `CanvasTexture`, `usePartSelectHandler` |
| `canvas/WindTunnelFX.tsx` | 15 `<Line>` streamlines, 220 instanced streak boxes, moving road stripes |
| `models/AeroVehicle.tsx` | Procedural 13-station lofted body (`buildSculptedBodyGeometry`), 6-station canopy (`buildCanopyGeometry`), box splitter/wing/diffuser/intakes/scoop, 4 wheels |
| `models/EngineAssembly.tsx` | Parametric I4/V6/V8 block, crank, rods, pistons, camshafts, exhaust runners, intake plenum, turbos |
| `hud/TopNav.tsx` | Mode tabs, live badge, camera presets, subject switcher, cutaway/CFD/audio toggles, preset `<select>`, STL/GLB export |
| `hud/BuilderSidebar.tsx` | Contextual left panel with raw `<input type="range">` sliders, paint swatches, dyno controls, aero sim controls |
| `hud/DynoChart.tsx` | SVG power/torque curve vs RPM with live cursor |
| `hud/MultiChannelTrace.tsx` | 4 stacked SVG live traces (`V_CAR`, `N_ENG`, `P_OUT`, `F_DRAG`) |
| `hud/AeroBalanceWidget.tsx` | SVG top-down CoP footprint + 4 ECU threshold alarm pills |
| `hud/TelemetryBar.tsx` | Bottom bar with gear box, speed readout, 15-LED RPM bar, power/drag/downforce/G, and S1/S2/S3 split pills |

### Store (`src/store/useStudioStore.ts`)
- **UI & View**: `mode`, `subject`, `cameraPreset`, `cameraNonce`, `showXray`, `showDimensions`, `showCfdHeatmap`, `audioEnabled`, `selectedPart`, `resetSimulationTrigger`
- **Engine (`EngineConfig`)**: `layout`, `boreMm`, `strokeMm`, `vAngleDeg`, `compressionRatio`, `aspiration`, `boostPsi`, `redlineRpm`
- **Vehicle (`VehicleConfig`)**: `noseHeight`, `cabinRake`, `tailTaper`, `rideHeightMm`, `rearWingAngleDeg`, `chassisMassKg`, `gearProfile`, `targetSpeedKmh`
- **Appearance (`paint`)**: `Record<PaintablePartId, { color, finish }>`
- **Simulation Controls**: `simRunning`, `throttle`, `manualRpm`, `dynoAutoSweep`
- **Telemetry (`LiveTelemetry`)**: `t`, `rpm`, `torqueNm`, `powerKw`, `powerHp`, `speedKmh`, `gear`, `dragN`, `downforceN`, `wheelForceN`, `rollingN`, `accelMs2`, `coolantTempC`, `peakSpeedKmh`, `zeroTo100S`, `zeroTo200S`, `zeroToTargetS`, `reachedTarget`, `bottleneck`, `history[]`
- **Actions**: `setMode`, `setSubject`, `setCameraPreset`, `setShowXray`, `setShowDimensions`, `setShowCfdHeatmap`, `setAudioEnabled`, `setSelectedPart`, `updateEngine`, `updateVehicle`, `updatePartPaint`, `setSimRunning`, `setThrottle`, `setManualRpm`, `setDynoAutoSweep`, `setTelemetry`, `applyPreset`, `triggerSimReset`

### Worker Messages (`src/simulation/simWorker.ts`)
- **Inbound (`WorkerInboundMessage`)**:
  - `{ type: 'reset' }` — resets time, speed, gear, split timers, and trace history.
  - `{ type: 'config', mode?, simRunning?, throttle?, manualRpm?, dynoAutoSweep?, engine?, vehicle? }` — updates simulation parameters.
- **Outbound**: Posts full `LiveTelemetry` snapshot (including cloned `history` array) every ~33ms (`30Hz`) driven by 4× `1/120s` physics substeps (`120Hz`).

### Lib & Solvers
- `src/simulation/engineMath.ts`: `getCylinderCount`, `computeDisplacementCc`, `sampleEngineAtRpm`, `computeEnginePerformance`, `solveSliderCrank`.
- `src/simulation/aeroSolver.ts`: `getGearSetup`, `computeAeroMetrics` (`frontalAreaM2`, `cd`, `cl`, `cdA`, `ldRatio`, `frontBalancePct`, drag/downforce/power at target, `maxGearSpeedKmh`).
- `src/lib/exporters.ts`: `exportSceneToStl`, `exportSceneToGltf`.
- `src/lib/engineAudio.ts`: `engineAudio` (`start`, `update`, `stop`).

---

## 3. Honest Critique

### A. Why the Car Looks Flat / Cheap
1. **Low-Resolution Loft & Boxy Sub-Parts**: `buildSculptedBodyGeometry` uses only 13 longitudinal stations (`radialSegments = 24`) driven by a single mathematical superellipse. Curved surfaces show polygonal faceting along the fenders and hood. The roof scoop, sidepod intakes, dorsal fin, splitter, diffuser, endplates, and rear wing airfoil are literal `boxGeometry` slabs.
2. **Missing Automotive Proportions & Engineering Anatomy**: No inner wheel wells/arch cutouts (tires intersect the body skin), no panel shut lines/gaps, no mesh grilles, no suspension wishbones/pushrods, no brake ducts, no sculpted aerofoil cross-section on the wing, and no see-through Venturi tunnels.
3. **Opaque Canopy & Flat Tire Geometry**: The cockpit glass uses opaque `meshPhysicalMaterial` (`opacity: 0.86`) rather than transmissive refractive glass (`transmission`, `ior`, `thickness`). Tires are flat cylinders without rounded sidewall shoulders or tread texture, and wheel spokes are flat intersecting bars.
4. **Lighting & Rendering Flatness**: No `@react-three/postprocessing` pipeline (`N8AO` crevice occlusion, selective `Bloom` on LED headlights/tail bar/exhausts, `SMAA`, `ACESFilmic` tone mapping), no `MeshReflectorMaterial` showroom floor, no flake normal map for metallic car paint, and no anisotropy on carbon twill or brushed alloy.
5. **Static Suspension & Steering**: `chassisGroupRef` only translates vertically with `downforceN`; it does not pitch (squat under acceleration / dive under braking) or steer front wheels.

### B. Why the UI Feels Cluttered & Unpolished
1. **Typography & Scale**: Almost every label uses `font-mono text-[9px]` or `text-[10px]`. Display headings (`Space Grotesk`/`Sora`) are absent, `Inter` is not actually loaded via `@fontsource` or Google Fonts, and numeric telemetry isn't visually separated from UI labels.
2. **Visual Noise & Derivative Styling**: Heavy `MECHFORGE // PIT WALL` terminology, multi-color borders (`cyan-400`, `amber-400`, `emerald-400`, `fuchsia-500`) across every box, and zero glass depth/noise texture make the UI feel like a cramped prototype rather than an original **Forged Light** Apple Vision / Linear-grade studio.
3. **Header & Control Density**: `TopNav` packs 12+ controls in a wrapping flex bar using native `<select>` and unstyled `<input type="range">` elements with no custom ticks, tooltips, collapsible/resizable docks, `Cmd+K` command palette, or undo/redo.
4. **Broken Mobile Layout**: At `390×844`, `BuilderSidebar` (`w-[264px]`) leaves almost no room for the 3D viewport, `TopNav` wraps onto multiple lines, and the right telemetry panel disappears (`hidden lg:flex`) with no mobile drawer or viewer fallback.
5. **Missing Product Journey**: No landing showcase (`/`), auth flows (`/login`, `/signup`, `/forgot`), onboarding, saved projects dashboard (`/dashboard`), A/B build comparison, design validity warnings, auto-tuner, or PDF spec export.

### C. What Hurts Performance & Maintainability
1. **30Hz Full-Tree React Re-renders**: `App.tsx`, `BuilderSidebar.tsx`, `TelemetryBar.tsx`, `DynoChart.tsx`, `MultiChannelTrace.tsx`, and `AeroBalanceWidget.tsx` subscribe directly to `telemetry` (updating 30×/sec with cloned `history[]` arrays), forcing heavy React reconciliation every 33ms.
2. **GPU Memory Leaks**: `AeroVehicle.tsx` recreates `BufferGeometry` on slider updates (`noseHeight`, `cabinRake`, `tailTaper`) without calling `.dispose()` on previous geometries; switching routes/modes does not systematically dispose GPU resources.
3. **No Adaptive DPR or Quality Tiers**: `<Canvas dpr={[1, 2]}>` is hardcoded without frame-time benchmarking (`Low`/`Med`/`High`/`Ultra`).
4. **Heavy Monolithic Bundle**: Everything loads eagerly into a single `~1.32 MB` JS chunk with zero `React.lazy` route/viewport code-splitting.
5. **Wind Tunnel Overhead**: 15 Drei `<Line>` components + per-frame `instanceColor` uploads and fixed-path straight lines add unnecessary draw calls and look disconnected from true 3D flow around the car.

---

## 4. Phased Remediation Checklist

- [x] **Phase 0**: Full repository read, baseline screenshots (`1440×900` & `390×844`), and `AUDIT.md` documented.
- [x] **Phase 1 — Brand & Design System ("Forged Light")**: Load `Sora` / `Inter` / `JetBrains Mono`, define CSS design tokens (`#07090C`–`#11151B`, warm Ember + cool Plasma accents, Blueprint light tokens, motion easings), build reusable UI primitives (`Button`, `IconButton`, `Slider`, `Toggle`, `SegmentedControl`, `Tabs`, `Tooltip`, `Card`, `Modal`, `Toast`, `Skeleton`, `Badge`, `Kbd`), integrate `framer-motion`/`motion` with `prefers-reduced-motion`, and initialize `CHANGELOG.md`.
- [x] **Phase 2 — Landing + Auth + Onboarding**: `/`, `/login`, `/signup`, `/forgot`, `/onboarding` with `react-router-dom`, live rotating turntable + scroll-driven morphing hero, auth-reactive 3D scene, validation & `authService.ts` (Supabase optional + `localStorage` fallback).
- [x] **Phase 3 — Project Dashboard**: `/dashboard` with IndexedDB project store, live 3D canvas thumbnail capture, templates, search/sort/duplicate/rename/delete/JSON import-export, autosave status, animated empty state.
- [x] **Phase 4 — Studio Shell**: Resizable/collapsible docks, sliding mode indicator, `Cmd+K` command palette, `?` shortcuts overlay, smooth 1.2s camera fly-throughs, undo/redo history, A/B compare mode, first-time spotlight tour.
- [x] **Phase 5 — "FORGE ARC" Hypercar & Hybrid GLB Pipeline**: 30+ station `CatmullRomCurve3`-driven lofted hypercar with sweeping single-arc roofline, split-blade nose, enclosed wheel fairings, central spine, see-through Venturi tunnels, continuous wrap-around light bar, refractive glass canopy, real NACA airfoil wing, forged multi-spoke wheels with tread/calipers, acceleration squat/dive & steering, procedural flake/twill materials, decal editor, plus optional `car.glb` loader + documentation.
- [x] **Phase 6 — Rendering Pipeline**: Procedural HDRI `Lightformer`s, 3-point studio rig, `ContactShadows` + `MeshReflectorMaterial` floor, `@react-three/postprocessing` (`N8AO`, selective `Bloom`, `SMAA`, `Vignette`, subtle speed chromatic aberration), adaptive quality presets (`Low`/`Med`/`High`/`Ultra`), and Photo Mode (4K PNG + 6s WebM turntable).
- [ ] **Phase 7 — Rebuilt Modes**: Modern Blueprint Sketch CAD (title block, arrows, centerlines, animated draw-in, real-time bore/stroke visual), Paint & Livery (hover outline, popover, decals, before/after slider, share link), PU Dyno (exploded view, cutaway section plane, valve motion, particle sparks, spectrum visualizer), Aero 300 Sim (3D `TubeGeometry` streamlines + wingtip vortices, diverging `Cp` colormap, cut-plane slice, force arrows, countdown + chase-cam shake, result score card).
- [ ] **Phase 8 — Engineering Value**: Design validity checker + one-click fixes, "Auto-tune for 300 km/h" optimizer, PDF spec sheet export, Metric/Imperial units toggle, student glossary tooltips & "Explain this" chart cards.
- [ ] **Phase 9 — Quality Gates**: Responsive mobile viewer (`390×844`), AA accessibility & keyboard nav, `React.lazy` code-splitting + geometry disposal + dev FPS monitor, Vitest unit & route smoke tests, `README.md`, and final before/after screenshot comparison.
