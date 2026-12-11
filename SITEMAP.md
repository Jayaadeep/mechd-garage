# MechD — Information Architecture & Sitemap

**Product**: MechD (`Design - Dynamics - Dyno`)  
**Hero Vehicle**: FORGE ARC (procedural multi-station spline chassis or optional Draco GLB)  
**Default Design System**: Forged Light (`#1d1c1b` optical charcoal + `#ffc7a8` copper + `#ff7d36` ember + `#33b3f1` plasma; `#dfd9d4` Blueprint stone drafting paper for Sketch CAD).

---

## Route Map & Access Model

All heavy 3D, catalog, dashboard, and legal pages are lazy-loaded via React `lazy()` + `<Suspense>` in `src/RouterApp.tsx` so initial landing and auth bundles remain minimal.

### 1. Public Routes (No Sign-In Required)

| Route | Component | Purpose |
| --- | --- | --- |
| `/` | `LandingPage` | Hero showcase with live FORGE ARC turntable, scroll storytelling, quick Guest entry, and footer navigation |
| `/catalog` | `Navigate -> /catalog/cars` | Redirects to primary vehicle catalog |
| `/catalog/cars` | `CarCatalogPage` | Virtualized 27,374-vehicle catalog with Web Worker search, facets, favorites, SI/Imperial toggle, comparison modal |
| `/catalog/engines` | `EngineCatalogPage` | Searchable 343-engine reference catalog linked directly to Power Unit Dyno |
| `/catalog/models` | `ModelsCatalogPage` | Real 3D Model Library (Sketchfab API search + OAuth/token stream, Private local CAD import, 11 CC0 game-style starter models) |
| `/lab` | `LabSamplePage` | Open Engineering Problem Lab with instant numerical checking, hints, and `"Show in 3D"` Studio deep links |
| `/credits` | `CreditsPage` | Live catalog counts, upstream dataset attributions, and accuracy commitments |
| `/about` | `AboutPage` | Product overview and architecture summary |
| `/privacy` | `PrivacyPage` | Client-first privacy overview (`Draft - have a lawyer review before launch.`) |
| `/terms` | `TermsPage` | Educational simulation terms & dataset rules (`Draft - have a lawyer review before launch.`) |
| `/help` | `HelpPage` | Student FAQ and zero-cost `mailto:support@mechd.app` feedback form |
| `/offline` | `OfflinePage` | Explicit offline fallback explaining local IndexedDB availability |

---

### 2. Auth & Onboarding Routes

| Route | Component | Purpose |
| --- | --- | --- |
| `/signup` | `SignupPage` | Account creation flow (split 3D FORGE ARC preview + form) |
| `/login` | `LoginPage` | Email/password + Social + Guest demo; validates same-origin `?returnTo=` redirect target |
| `/forgot` | `ForgotPage` | Password recovery request screen |
| `/reset` | `AuthRouteStatusPage` | Mapped password reset route (full strength-checked reset UI ships in Phase C) |
| `/verify-email` | `AuthRouteStatusPage` | Mapped verification status route (resend cooldown & focus auto-check ship in Phase C) |
| `/auth/callback` | `AuthRouteStatusPage` | Mapped OAuth callback handler route (CSRF state + same-origin return validation ship in Phase C) |
| `/onboarding` | `ProtectedRoute -> OnboardingPage` | Role, starter preset, and accent onboarding flow |

---

### 3. Application Routes (Guest Mode + Account Access)

| Route | Access Model | Purpose |
| --- | --- | --- |
| `/studio/:projectId` (`/studio` -> `/studio/default`) | **Guest-Allowed** (local IndexedDB persistence + non-blocking Guest banner prompting account creation for cross-device sync) | Full 4-mode CAD/Paint/Dyno/Aero 3D engineering workbench (`FORGE ARC` + archetypes + Sketchfab/local models) |
| `/app` (`/dashboard` alias -> `/app`) | **Account-Required** (`ProtectedRoute` redirects to `/login?returnTo=...`) | Garage dashboard, templates, 353 top designs, JSON import/export, 3D thumbnails |
| `/app/projects` | **Account-Required** (`ProtectedRoute`) | Filtered saved projects gallery |
| `/app/lab/progress` | **Account-Required** (`ProtectedRoute`) | Saved Lab problem progress view |
| `/app/settings` | **Account-Required** (`ProtectedRoute`) | Profile, security, appearance, JSON data export, and session/danger-zone route |

---

### 4. Global Resilience & Redirect Security

- **Same-Origin `returnTo` Guard (`src/lib/routeGuard.ts`)**: `validateSameOriginReturnTo` rejects protocol-relative (`//`), schema (`http:`, `javascript:`), and cross-origin URLs before post-login navigation.
- **On-Brand Error Recovery (`src/pages/SystemPages.tsx`)**: `NotFoundPage` (`*`), `AppErrorBoundary`, and live `OfflineBanner` protect every route.
- **Storage Migration (`src/services/storageMigration.ts`)**: Preserves saved builds, catalog caches, uploaded CAD assets, and auth state seamlessly from previous keys into `mechd_*` keys with a migration backup flag.
