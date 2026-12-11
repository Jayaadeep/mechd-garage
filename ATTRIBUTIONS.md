# Mechora — Data Sources & Attributions

Auto-generated from `public/catalog/manifest.json` on 2026-12-11T05:59:53.281Z.

## Live Catalog Totals
- **Vehicles**: 27,374 (7,701 with official physical mass/dimensions; remaining use clearly marked Archetype class estimates)
- **Engines**: 343 (46 engineering kinematic templates + 297 Wikidata engine records)
- **Vehicle Archetypes**: 41
- **Bundled Real 3D Models**: 0 (Community & CC0 starter packs arrive in Phase 3)
- **Shards**: 14 files under `public/catalog/vehicles/` (index.json: 12.70 MB)

## Upstream Public Sources

| Source | License | Records | Coverage Notes | Retrieved |
| --- | --- | ---: | --- | --- |
| [U.S. Department of Energy / EPA FuelEconomy.gov Vehicle Dataset](https://www.fueleconomy.gov/feg/download.shtml) | US Federal Public Domain | 16,452 | Deduplicated from 50,744 raw EPA records (1984–present). Provides official make, model, year, drive, transmission, fuel, cylinders, displacement, aspiration. | 2026-12-11 |
| [Wikidata Automobile Models (Q3231690) & Linked Engines](https://www.wikidata.org/wiki/Wikidata:Licensing) | CC0 1.0 Universal (Public Domain) | 11,736 | 7959 matched into EPA vehicles + 10922 standalone historic/global vehicles + 297 linked engine records. Provides official mass, wheelbase, length, width, height, country, and top speed where recorded. | 2026-12-11 |
| [NHTSA Product Information Catalog and Vehicle Listing (vPIC)](https://vpic.nhtsa.dot.gov/api/) | US Federal Public Domain | 12,475 | Verified 12,475 global make records (372 passenger/truck canonical makes). | 2026-12-11 |
| [Mechora Parametric Archetypes & Reference Engine Templates](https://github.com/Jayaadeep/mechora) | Estimated class baselines (marked Estimated in UI) | 87 | 41 parametric vehicle archetypes and 46 reference engine kinematics/thermodynamic templates used when OEM dimensions are unavailable. | 2026-12-11 |

## Legal & Accuracy Commitments
- No trademarked manufacturer badges or logos are painted on generic parametric bodies.
- Unknown specs remain `null` (`unknown` in UI) or carry `confidence: "estimated"` badges derived transparently from vehicle body class.
- GrabCAD assets are never bundled or re-hosted; only local user-owned CAD imports and authenticated Sketchfab API downloads (Phase 3) are supported.
