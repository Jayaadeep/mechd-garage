# MechD — Data Sources & Attributions

Auto-generated from `public/catalog/manifest.json` on 2026-12-11T05:59:53.281Z.

## Live Catalog Totals
- **Vehicles (Tier A)**: 27,374 (7,701 with official physical mass/dimensions; remaining use clearly marked Archetype class estimates)
- **Preloaded Top Car Designs**: 353 default builds in `public/catalog/top_designs.json`
- **Engines**: 343 (46 engineering kinematic templates + Wikidata engines)
- **Vehicle Archetypes (Tier B)**: 41
- **Bundled Real 3D Models (CC0/MIT Game-Style)**: 11
- **Shards**: 14 files under `public/catalog/vehicles/`

## Upstream Public Sources & Bundled Assets

| Source | License | Records | Coverage Notes | Retrieved |
| --- | --- | ---: | --- | --- |
| [U.S. Department of Energy / EPA FuelEconomy.gov Vehicle Dataset](https://www.fueleconomy.gov/feg/download.shtml) | US Federal Public Domain | 16,452 | Deduplicated from 50,744 raw EPA records (1984–present). Provides official make, model, year, drive, transmission, fuel, cylinders, displacement, aspiration. | 2026-12-11 |
| [Wikidata Automobile Models (Q3231690) & Linked Engines](https://www.wikidata.org/wiki/Wikidata:Licensing) | CC0 1.0 Universal (Public Domain) | 11,736 | 7959 matched into EPA vehicles + 10922 standalone historic/global vehicles + 297 linked engine records. Provides official mass, wheelbase, length, width, height, country, and top speed where recorded. | 2026-12-11 |
| [NHTSA Product Information Catalog and Vehicle Listing (vPIC)](https://vpic.nhtsa.dot.gov/api/) | US Federal Public Domain | 12,475 | Verified 12,475 global make records (372 passenger/truck canonical makes). | 2026-12-11 |
| [MechD Parametric Archetypes & Reference Engine Templates](https://mechd.app) | Estimated class baselines (marked Estimated in UI) | 87 | 41 parametric vehicle archetypes and 46 reference engine kinematics/thermodynamic templates used when OEM dimensions are unavailable. | 2026-12-11 |
| [Zuujis CC0 Cars & KenneyNL Racing Starter 3D Pack (Game-Style)](https://github.com/zuujis-cc0/free-game-assets-cars) | CC0-1.0 / MIT | 11 | 11 game-style .glb vehicle shells bundled under public/models/cc0/ with full credit. | 2026-12-11 |

## Bundled CC0 / MIT 3D Vehicle Models (Game-Style)
- **Bluehour Coupe (CC0 Game-Style)** — Author: [Zuujis](https://github.com/zuujis-cc0/free-game-assets-cars) · License: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) (`/models/cc0/bluehour.glb`)
- **Broadside Sedan (CC0 Game-Style)** — Author: [Zuujis](https://github.com/zuujis-cc0/free-game-assets-cars) · License: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) (`/models/cc0/broadside.glb`)
- **Longnote GT (CC0 Game-Style)** — Author: [Zuujis](https://github.com/zuujis-cc0/free-game-assets-cars) · License: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) (`/models/cc0/longnote.glb`)
- **Quickstep Hatch (CC0 Game-Style)** — Author: [Zuujis](https://github.com/zuujis-cc0/free-game-assets-cars) · License: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) (`/models/cc0/quickstep.glb`)
- **Skipjack Compact (CC0 Game-Style)** — Author: [Zuujis](https://github.com/zuujis-cc0/free-game-assets-cars) · License: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) (`/models/cc0/skipjack.glb`)
- **Windshift Sport (CC0 Game-Style)** — Author: [Zuujis](https://github.com/zuujis-cc0/free-game-assets-cars) · License: [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/) (`/models/cc0/windshift.glb`)
- **Kenney Racing Motorcycle (MIT Game-Style)** — Author: [KenneyNL](https://github.com/KenneyNL/Starter-Kit-Racing) · License: [MIT](https://opensource.org/licenses/MIT) (`/models/cc0/kenney-motorcycle.glb`)
- **Kenney Racing Truck Red (MIT Game-Style)** — Author: [KenneyNL](https://github.com/KenneyNL/Starter-Kit-Racing) · License: [MIT](https://opensource.org/licenses/MIT) (`/models/cc0/kenney-truck-red.glb`)
- **Kenney Racing Truck Green (MIT Game-Style)** — Author: [KenneyNL](https://github.com/KenneyNL/Starter-Kit-Racing) · License: [MIT](https://opensource.org/licenses/MIT) (`/models/cc0/kenney-truck-green.glb`)
- **Kenney Racing Truck Purple (MIT Game-Style)** — Author: [KenneyNL](https://github.com/KenneyNL/Starter-Kit-Racing) · License: [MIT](https://opensource.org/licenses/MIT) (`/models/cc0/kenney-truck-purple.glb`)
- **Kenney Racing Truck Yellow (MIT Game-Style)** — Author: [KenneyNL](https://github.com/KenneyNL/Starter-Kit-Racing) · License: [MIT](https://opensource.org/licenses/MIT) (`/models/cc0/kenney-truck-yellow.glb`)

## Legal & Accuracy Commitments
- No trademarked manufacturer badges or logos are painted on generic parametric bodies.
- Unknown specs remain `null` (`unknown` in UI) or carry `confidence: "estimated"` badges derived transparently from vehicle body class.
- GrabCAD assets are never bundled or re-hosted; only CC0/MIT game-style packs, local user-owned CAD imports, and authenticated Sketchfab API downloads are supported.
