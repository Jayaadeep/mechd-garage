# MechForge 3D — Phase 0 Data Source Verification

**Verified At:** `2026-12-11T05:40:53.209Z`  
**Verification Script:** [scripts/verify-sources.ts](file:///Users/jayadeep/Documents/mechforge-studio/scripts/verify-sources.ts)  
**Policy:** Zero scraped websites, zero redistributed GrabCAD/non-open assets, zero fabricated specs. Every ingested value retains source, URL, retrieval date, and confidence (`official | derived | estimated | user`).

---

## Executive Summary

| Source | Status | HTTP | Scale / Count | Primary Value | Key Limits |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FuelEconomy.gov** | **OK** | `200` | `50,744` bulk CSV records (`44` years, `84` columns) | US 1984–present trims, drivetrain, transmission, cylinders, displacement, fuel/EV/hybrid flags | No curb mass, wheelbase, exterior L/W/H, power, torque, or Cd/Af |
| **NHTSA vPIC** | **OK** | `200` | `12,475` total makes (`195` passenger car makes) | Canonical US make/model registry (`1981+`) | Registry only unless decoding specific 17-char VINs |
| **Wikidata SPARQL + `wbgetentities`** | **OK** | `200` | `13,578` direct `Q3231690` (`car model`) items | Global + historic models, dimensions (`length`, `width`, `height`, `wheelbase`, `mass`), linked engines (`P516`) & makers (`P176`) | Heavy SPARQL joins time out; `power` & `country` frequently reside on linked `P516`/`P176` entities |
| **Sketchfab Data API v3** | **OK** | `200` / `401` | Paginated search (`hasNextCursor: true`) | Live search for `cc0,by,by-sa` downloadable 3D models + author/license/thumbnails | `/download` returns `401` without end-user Sketchfab OAuth token |

---

## 1. FuelEconomy.gov (US EPA / DOE)

- **REST Base:** `https://www.fueleconomy.gov/ws/rest`
- **Bulk CSV Endpoint:** `https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip`
- **REST Probe Counts:**
  - Model years menu: `44` years
  - Makes in `2024`: `49` makes
  - `2024 Toyota` models: `71` models
  - Sample vehicle record (`id=47085`, `2024 Toyota Camry`): `103` JSON keys (`cylinders: "6"`, `displ: "3.5"`, `drive: "Front-Wheel Drive"`, `trany: "Automatic (S8)"`, `VClass: "Midsize Cars"`, `fuelType1: "Regular Gasoline"`).
- **Bulk CSV Verification (`vehicles.csv.zip`):**
  - Zip size: `2,233,015` bytes (`~2.23 MB`), `84` CSV columns, **`50,744` total records**.
  - **Field Coverage across `50,744` rows:**

| Field | Present | Coverage | Notes |
| :--- | :--- | :--- | :--- |
| `make` | `50,744` | `100.0%` | Official make label |
| `model` | `50,744` | `100.0%` | Official trim/model string |
| `year` | `50,744` | `100.0%` | 1984–present |
| `VClass` | `50,744` | `100.0%` | EPA body class (maps cleanly to parametric archetypes) |
| `trany` | `50,733` | `100.0%` | Transmission type & gear count |
| `fuelType1` | `50,742` | `100.0%` | Primary fuel (plus `atvType` `13.9%`, `evMotor` `7.4%`) |
| `comb08` | `50,744` | `100.0%` | Combined MPG |
| `drive` | `49,558` | `97.7%` | FWD / RWD / AWD / 4WD |
| `cylinders` | `49,003` | `96.6%` | Missing primarily on pure EVs |
| `displ` | `49,004` | `96.6%` | Liters displacement (`tCharger` / `sCharger` also present) |
| `eng_dscr` | `32,206` | `63.5%` | Engine notes / valvetrain / hybrid descriptors |

- **Missing Engineering Fields:** `curbMass`, `wheelbase`, `length`, `width`, `height`, `power`, `torque`, `topSpeed`, `0–100`, `Cd`/`Af`. These will be merged from Wikidata where available or marked `estimated` from EPA `VClass` archetype baselines.

---

## 2. NHTSA vPIC API

- **Endpoint:** `https://vpic.nhtsa.dot.gov/api/`
- **Verified Counts:**
  - `GetAllMakes?format=json`: **`12,475` makes** (includes passenger cars, trucks, buses, trailers, motorcycles).
  - `GetMakesForVehicleType/car?format=json`: **`195` passenger car makes**.
  - `GetModelsForMake/toyota?format=json`: **`58` models** (e.g., `{ Make_ID: 448, Make_Name: "Toyota", Model_ID: 2206, Model_Name: "Scion xA" }`).
- **Limits:** Coverage is US-regulated vehicles `1981+` only; non-VIN endpoints provide canonical make/model/type registries without mass, wheelbase, or engine specs. Useful as the canonical make/model normalizer across datasets.

---

## 3. Wikidata SPARQL + MediaWiki `wbgetentities` (`Q3231690`)

- **Endpoints:** `https://query.wikidata.org/sparql` and `https://www.wikidata.org/w/api.php`
- **Total Direct `wdt:P31 wd:Q3231690` (`car model`) Count:** **`13,578` items**
- **Query Performance Lesson:** Joining arbitrary predicates (`?car ?p ?val . ?prop wikibase:directClaim ?p`) in SPARQL timed out at `45s`. Fetching QIDs in lightweight SPARQL batches plus `wbgetentities` (`50` entities per call) completed in ~2 seconds.
- **Dynamically Discovered Property IDs (from 50 `Q3231690` sample entities):**
  - `P176` (`manufacturer`), `P1716` (`brand`), `P495` (`country of origin`), `P17` (`country`), `P571` (`inception`), `P580` (`start time`), `P582` (`dissolved/end date`), `P2067` (`mass`), `P2043` (`length`), `P2049` (`width`), `P2048` (`height`), `P3039` (`wheelbase`), `P516` (`powered by`), `P2052` (`speed`), `P155`/`P156` (`follows`/`followed by`).
- **Field Coverage across 200-item SPARQL Batch:**

| Engineering Field | Discovered Property | Present (`n=200`) | Coverage | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Manufacturer | `P176` | `193` | `96.5%` | Country often stored on manufacturer item |
| Engine link (`powered by`) | `P516` | `140` | `70.0%` | Links to engine Q-items (e.g., `Q502048`) |
| Width | `P2049` | `123` | `61.5%` | Millimeters (SI conversion at ingest) |
| Length | `P2043` | `119` | `59.5%` | Millimeters |
| Height | `P2048` | `111` | `55.5%` | Millimeters |
| Wheelbase | `P3039` | `111` | `55.5%` | Millimeters |
| Mass | `P2067` | `57` | `28.5%` | Kilograms |
| Inception year | `P571` | `20` | `10.0%` | Often sits on generation/series items |
| Country of origin | `P495` | `19` | `9.5%` | Higher when resolved via `P176 -> P17/P495` |
| Direct Power | — | `0` | `0.0%` | Resides on linked `P516` engine entities or qualifiers |

- **Sample Verified Record:** `Alfa Romeo 159` (`Q1610`): `length=4661 mm`, `width=1830 mm`, `height=1417 mm`, `wheelbase=2700 mm`, `manufacturer=Q940689`, `poweredBy=Q502048`.

---

## 4. Sketchfab Data API v3

- **Search Endpoint Tested:** `https://api.sketchfab.com/v3/search?type=models&q=sports%20car&downloadable=true&licenses=cc0,by,by-sa&count=5`
- **Status:** `200 OK`, returned `5` models with `hasNextCursor: true`.
- **Response Fields Available:** `uid`, `name`, `viewerUrl`, `isDownloadable`, `vertexCount`, `faceCount`, `license: { uid, label }`, `user: { displayName, username, profileUrl }`, `thumbnails.images[]`.
- **Sample Result:** `"Cartoon Sports Car"` (`uid: 0fd87559642a41b7a7924876ad3e9399`), `license: "CC Attribution"`, `author: "RCC Design"`, `11,818` vertices / `19,732` faces, `5` thumbnails.
- **Download Endpoint (`/v3/models/{uid}/download`):** Returned **`401 Unauthorized`** unauthenticated, verifying that end-user Sketchfab OAuth login is required to retrieve signed `.glb` archive URLs at runtime.

---

## Ingestion & Merging Strategy (Ready for Phase 1)

1. **FuelEconomy.gov bulk CSV (`50,744` trims)** provides the primary modern US spec backbone (`1984–present`, drivetrain, transmission, cylinders, displacement, fuel/EV).
2. **Wikidata (`13,578` `Q3231690` models, fetched politely via batched `wbgetentities` + decade SPARQL)** supplies global/historic coverage (`1886–present`), real physical dimensions (`length`, `width`, `height`, `wheelbase`, `mass`), and resolves linked `P176` manufacturer countries + `P516` engine entities for power/cycle/configuration data.
3. **NHTSA vPIC (`195` passenger car makes, `12,475` total makes)** normalizes canonical make/model names during deduplication.
4. **Honest Metadata & Estimations:** Any missing mass/wheelbase/power/Cd on a FuelEconomy-only trim is derived or estimated from its `VClass` / displacement class and explicitly tagged `confidence: "estimated"`; unknown values stay `null` (`"unknown"` in UI).
5. **Sketchfab Runtime Integration:** Client-side Data API v3 search (`downloadable=true&licenses=cc0,by,by-sa`) + end-user Sketchfab OAuth PKCE/Implicit flow for `.glb` downloads, never bundled in the repo.
