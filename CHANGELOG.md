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

## 01 Sketch CAD Rebuild — Exploded Technical Line-Art Studio (Mechora)
- Rebuilt `[data-theme="blueprint"]` in `src/index.css` into warm drafting greige `#E2DEDA` paper with dark ink `#4A4744`, red playhead `#D94432`, and subtle multiply paper grain.
- Built `src/components/canvas/TechnicalLineArt.tsx` using `LineSegments2` + `LineSegmentsGeometry` + `LineMaterial` (`1.6px` contour/heavy, `1.0px` `28°` crease, `0.6px` `14°` detail, optional `GreaterDepth` `25%` occluded hidden dashed lines, backface clip-space smooth silhouette shader, dash reveal animation, cached geometry edge WeakMap, and staggered `easeOutExpo` `<ExplodedPart>` + `<TechnicalCenterline>` + `<TechnicalHatchDisc>`).
- Wired both **FORGE ARC** car sub-assemblies (`monocoque`, `nose_blade`, `canopy`, `cockpit`, `front_wing`, `rear_wing`, `diffuser`, `engine_bay`, `gearbox`, `exhaust`, `suspension`, `brake_assembly`, `wheel_rim`, `wheel_tire`) and **Power Unit** internal parts (`block`, `oil_pan`, `crankshaft`, `flywheel`, `con_rods`, `pistons`, `cyl_head`, `camshafts`, `valves`, `intake`, `exhaust_manifold`, `turbo`), plus generic `ExplodedMeshAutoSplitter.tsx` with inline student part renaming.
- Built `src/components/sketch/SketchViewportOverlay.tsx` with top-left editorial headline + live subject switcher (`Full Car` / `Power Unit` / `Chassis`), top-right live spec sheet title block, 60fps zero-re-render depth-scaled & collision-avoided floating part labels with hairline SVG leaders, dark bottom-right `"Mass breakdown"` card with proportional segmented bar and interactive legend, horizontal ruler explode scrubber (`Space` / arrow shortcuts), and collapsed mobile `390×844` bottom sheet.
- Added true vector **SVG**, **4K PNG** (`Paper` and `Alpha`), and zero-dependency client-side **PDF Spec Sheet** exporters in `src/lib/exporters.ts` alongside existing STL/GLB exports.

## Design Polish Pass — Warm Optical Charcoal, Copper Rim-Light & Instrument Scrubber
- Refined `[data-theme="forged"]` (`#1d1c1b` optical charcoal, `#151514` recessed canvas, `#222120` instrument cards, `#f6f4f2` ink, `#ffc7a8` copper rim-light reflections in `Viewport3D.tsx` and `HeroStageCanvas.tsx`) and `[data-theme="blueprint"]` (`#dfd9d4` archival stone paper, `#2c2825` crisp ink, `#ff4b4b` needle playhead).
- Upgraded `SketchViewportOverlay.tsx` floating part callouts to borderless micro-chips with `45°` chamfered SVG leader polylines, and stacked the dark `Mass breakdown` card (`3`-column legend) cleanly above a `57`-tick hairline ruler scrubber at bottom-right so the entire center/bottom stage breathes cleanly.

## Catalog Phase 2 — Preloaded 353 Top Car Designs, CC0 3D Kits & `/catalog/cars` Browser
- Downloaded **11 verified CC0 / MIT game-style `.glb` models** (`zuujis-cc0/free-game-assets-cars` and `KenneyNL/Starter-Kit-Racing`) into `public/models/cc0/` with license & credit metadata in `public/models/cc0/models.json`, synced to `manifest.json` and `ATTRIBUTIONS.md`.
- Built `scripts/build-top-designs.ts` generating **353 preloaded Top Car Designs** (`public/catalog/top_designs.json`, spanning all 41 archetypes & 10 eras) directly from FuelEconomy.gov + Wikidata `Q3231690` + NHTSA public specs, each pre-mapped with engine, aerodynamic, chassis dimension, suspension, and trademark-free paint configurations.
- Built multi-archetype parametric 3D generator (`src/components/models/archetypeGeometry.ts` + `src/components/models/ArchetypeVehicle.tsx`) rendering class-accurate lofted silhouettes & wheel arrangements across all 41 vehicle archetypes with **all 14 exploded car parts and 12 internal engine parts** included cleanly, plus bundled CC0 GLB support via `ExplodedMeshAutoSplitter`.
- Upgraded Dashboard **New Build** modal (`src/pages/DashboardPage.tsx`) to default to the **353 Preloaded Top Car Designs** (searchable, categorized, with random top car selector), alongside Quick Studio Templates (`4`) and CC0 3D Kits (`11`).
- Built `/catalog/cars` (`src/pages/CarCatalogPage.tsx`) with virtualized `react-window` 60fps browsing across **27,374 vehicles**, Web Worker `MiniSearch` & facet filtering, Favorites, SI/Imperial toggle, `"Compare up to 4"` modal, and one-click `"Open 3D"` studio launch.

## Catalog Phase 3 — Real 3D Model Library & Click-to-Inspect Sketch Studio
- Fixed Sketch CAD default state: changed `explodeProgress` default from `0.62` to `0` (`useStudioStore.ts`) so cars load cleanly assembled, hid cluttered floating callouts until exploded or clicked (`SketchViewportOverlay.tsx`), and enabled smooth **single-part click pull-out** (`TechnicalLineArt.tsx`: clicking any individual car/engine part slides out and labels only that clicked component, while keeping everything else assembled).
- Built `src/services/sketchfabService.ts` integrating the official **Sketchfab Data API v3 + Download API** (`licenses=cc0,by,by-sa`, NC excluded, `viewOnly` enforced on `CC-BY-ND`, end-user OAuth2 / personal API token stored locally, GLB assets cached privately in IndexedDB, never bundled in repo).
- Built `src/services/localModelStore.ts` + `src/components/models/LoadedRealVehicle.tsx` supporting real GLB/GLTF (with Draco decoding), STL, and OBJ models from Sketchfab or private browser drag-and-drop CAD files (`IndexedDB`), with auto-centering, ground alignment, length scaling, wheel spin detection, Paint tinting lock on `CC-BY-ND`, and single-part Sketch explosion.
- Built `/catalog/models` (`src/pages/ModelsCatalogPage.tsx`) and `src/components/hud/RealModelMatchModal.tsx` (wired into Studio `BuilderSidebar.tsx`, `CarCatalogPage.tsx` `"Real 3D"` quick links, `DashboardPage.tsx`, and visible `"Models provided by Sketchfab"` + author/license attribution badge in `App.tsx`).

## MechD Rename & Information Architecture (Phase A + Phase B)
- **Phase A (Safe Rename to MechD)**:
  - Created `src/brand.ts` as single source of truth (`MechD`, tagline `Design - Dynamics - Dyno`, `mechd.app`, `support@mechd.app`, Forged Light colors, `<MechDMark />` & `<MechDWordmark />`).
  - Added static light/dark SVG favicons (`public/favicon.svg`, `public/favicon-dark.svg`) and `public/manifest.webmanifest`.
  - Replaced all product strings, titles, package metadata, export filenames, PDF/SVG title blocks, and documentation references while keeping `"FORGE ARC"` as the hero car name.
  - Built `src/services/storageMigration.ts` migrating legacy `localStorage` and IndexedDB stores safely on boot into `mechd_*` keys with backup flags.
- **Phase B (Information Architecture & Guest/Account Routing)**:
  - Updated `src/RouterApp.tsx` with lazy-loaded public (`/`, `/catalog/*`, `/lab`, `/credits`, `/about`, `/privacy`, `/terms`, `/help`, `/offline`), auth (`/signup`, `/login`, `/forgot`, `/reset`, `/verify-email`, `/auth/callback`, `/onboarding`), and app routes (`/studio/:projectId` Guest-allowed, `/app`, `/app/projects`, `/app/lab/progress`, `/app/settings`).
  - Added `validateSameOriginReturnTo` (`src/lib/routeGuard.ts`), Guest Mode Studio banner (`src/App.tsx`), 404/ErrorBoundary/OfflineBanner recovery (`src/pages/SystemPages.tsx`), public Engine Catalog (`/catalog/engines`), Open Problem Lab (`/lab`), Draft Legal/Help pages (`src/pages/PublicInfoPages.tsx`), and `SITEMAP.md`.








