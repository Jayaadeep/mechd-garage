# MechForge 3D — Changelog

## Phase 0 — Repository Audit
- Audited all 24 configuration, simulation, 3D, and HUD source files.
- Captured baseline `1440×900` and mobile `390×844` browser measurements.
- Documented geometry, lighting, typography, responsiveness, and performance findings in [AUDIT.md](file:///Users/jayadeep/Documents/mechforge-studio/AUDIT.md).

## Phase 1 — "Forged Light" Design System & Studio Polish
- Loaded self-hosted variable fonts: **Sora** (display), **Inter** (UI), and **JetBrains Mono** (numeric telemetry).
- Defined CSS design tokens in `src/index.css` (`forged` dark graphite `#07090C`–`#11151B` + warm **Ember** `#F97316`/`#F59E0B` + cool **Plasma** `#38BDF8`/`#22D3EE`, plus `blueprint` light tokens for Sketch CAD, frosted `.mf-glass` noise panels, and `prefers-reduced-motion` support).
- Created reusable UI component library in `src/components/ui/`: `Button`, `IconButton`, `Slider` (with live values & tick marks), `Toggle`, `SegmentedControl` (spring `layoutId` pill), `Tabs`, `Tooltip`, `Card`, `Modal`, `Toast`, `Skeleton`, `Badge`, `Kbd`.
- Upgraded Studio HUD (`TopNav`, `BuilderSidebar`, `TelemetryBar`, `MultiChannelTrace`, `AeroBalanceWidget`, `DynoChart`, `App`) to the Forged Light design tokens and fixed mobile `390×844` responsiveness with slide-over Builder and Telemetry drawers so the 3D viewport stays full-width on mobile.

## Phase 2 — Landing, Auth & Onboarding
- Added `react-router-dom` routing across `/`, `/login`, `/signup`, `/forgot`, `/onboarding`, `/dashboard`, and `/studio/:id` with protected route guards and session persistence.
- Implemented `src/services/authService.ts` (free-tier Supabase GoTrue REST adapter when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are provided, with offline `localStorage` fallback) and `src/store/useAuthStore.ts`.
- Built `src/pages/LandingPage.tsx` + `src/components/canvas/HeroStageCanvas.tsx` with a reflective `MeshReflectorMaterial` turntable, mouse parallax, animated stat counters, and scroll-driven 3D morphing across Sketch, Paint, Dyno, and Aero sections.
- Built `src/pages/AuthPages.tsx` (split 3D reactive scene where valid email turns on headlights and password focus revs the power unit, inline validation, password strength meter, Google/GitHub/Guest demo triggers, email verification, and password reset) and `src/pages/OnboardingPage.tsx` (3-step role, starter preset, and accent setup).
- Fixed the `TopNav` native `<select>` caret wrapping using `appearance-none` + `<ChevronDown>`.

## Phase 3 — Project Dashboard & IndexedDB Persistence
- Implemented `src/services/projectStore.ts` with IndexedDB (`mechforge_projects_db`) CRUD, `localStorage` fallback, starter seeding, and `.mechforge.json` import/export.
- Built `src/pages/DashboardPage.tsx` with 4 starter templates (`Track Hypercar`, `Streamliner`, `Hill-Climb Beast`, `Blank`), search & multi-key sorting, rename/duplicate/delete modals, animated SVG empty state, and real rendered 3D WebGL thumbnail previews.
- Wired `/studio/:id` autosave (`650ms` debounce) + live canvas `toDataURL` thumbnail capture and `TopNav` `Saving…` / `Saved` status indicator.

## Phase 4 — Studio Shell & Productivity Tools
- Added 30-step Undo/Redo history (`past` / `future` snapshots) with `Cmd/Ctrl+Z` and `Shift+Cmd/Ctrl+Z` shortcuts and `TopNav` history buttons.
- Made left Inspector and right Telemetry docks drag-resizable and collapsible (`[` / `]` shortcuts + restore buttons on viewport edges), with `AnimatePresence` mode cross-fade.
- Implemented `CommandPalette` (`Cmd/Ctrl+K`), `ShortcutsModal` (`?`), `CompareModal` (A/B design delta table against saved builds or starter templates), `Share` link encoding, `Export` menu (`STL`/`GLB`), and `GuidedTour` for first-time users.
- Upgraded `CameraRig` in `Viewport3D.tsx` to `1.2s` ease-out-expo camera fly-through transitions.

## Phase 5 & 6 — "FORGE ARC" Hypercar, Hybrid GLB & Rendering Pipeline
- Replaced `AeroVehicle.tsx` with the original **FORGE ARC** hypercar (`src/components/models/forgeArcGeometry.ts`): 48-station `CatmullRomCurve3` lofted monocoque (`3.20m` wheelbase, `1.95m` width, `1.05m` height), split-blade nose with continuous front/rear LED light bars, sculpted sidepod intakes, coke-bottle rear taper, visible Venturi tunnels & curved diffuser strakes, recessed front/rear wheel wells, and smooth centerline normals.
- Built real **NACA 4-digit cambered aerofoils** with twist/taper for the multi-element front wing (rolled tips) and central swan-neck dual-element rear wing with cutout endplates.
- Built `LatheGeometry` grooved tires (sidewall bulge, rounded shoulder, 4 tread grooves), 10-spoke instanced forged rims + barrel/lip + center-lock hub, drilled brake discs + calipers, double wishbone/pushrod suspension with dynamic acceleration squat/dive & steering, cockpit glass with driver helmet & split Y-halo arch, and mid-engine exhaust piping.
- Added procedural metallic flake normal map, 2×2 carbon twill, brushed metal, clean 30° Sketch edges + hidden-line dashed toggle + 3D dimension arrows, reflective `MeshReflectorMaterial` floor, `PerformanceMonitor` adaptive DPR, ACES Filmic tone mapping, selective Bloom (`@react-three/postprocessing`), and optional Draco `/models/forge-arc.glb` hybrid loader documented in `README.md`.

## Catalog Phase 1 — Open-Data Catalog Layer, Sharding & Live Attributions
- Defined `zod` schemas in `src/catalog/schemas.ts` (`VehicleSpec`, `VehicleIndexItem`, `EngineSpec`, `ModelAsset`, `ProblemDef`, `CatalogManifest`) with strict SI-internal physical units, source provenance (`source`, `sourceUrl`, `retrievedAt`, `confidence`), and unit converters in `src/catalog/units.ts`.
- Defined 41 parametric vehicle archetype baselines in `src/catalog/archetypes.ts` across historic, everyday, performance, and two-wheeler categories.
- Built `scripts/ingest-catalog.ts` (`npm run ingest`), ingesting **50,744** FuelEconomy.gov bulk rows (deduplicated to **16,452** configurations), **12,475** NHTSA vPIC makes, and **11,736** Wikidata `Q3231690` models (+ linked engines & manufacturers) into **27,374** sharded vehicles (`14` shards, **7,701** with official Wikidata mass/dimensions), **343** engines (`46` kinematic templates + **297** Wikidata engines), `public/catalog/index.json`, `public/catalog/manifest.json`, and auto-generated `ATTRIBUTIONS.md`.
- Implemented `src/catalog/catalogWorker.ts` (`MiniSearch` Web Worker indexing/filtering/sorting) and `src/catalog/catalogClient.ts` (IndexedDB `mechforge_catalog_db` caching + lazy shard loader).
- Built `/credits` (`src/pages/CreditsPage.tsx`) and added live catalog counts from `manifest.json` onto `LandingPage.tsx`.





