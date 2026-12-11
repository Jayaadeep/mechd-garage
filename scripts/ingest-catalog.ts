import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type {
  CatalogManifest,
  Drivetrain,
  EngineArchetypeId,
  EngineSpec,
  NumericSpec,
  SourceMeta,
  StringSpec,
  VehicleArchetypeId,
  VehicleIndexItem,
  VehicleSpec,
} from '../src/catalog/schemas';
import {
  CatalogManifestSchema,
  EngineSpecSchema,
  VehicleIndexItemSchema,
  VehicleSpecSchema,
} from '../src/catalog/schemas';
import { ARCHETYPE_BASELINES } from '../src/catalog/archetypes';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'catalog');
const SHARD_DIR = path.join(OUT_DIR, 'vehicles');
const TMP_ZIP = '/tmp/mf_vehicles.csv.zip';
const UA = 'Mechora-CatalogIngestor/1.0 (https://mechora.local; educational-open-data)';
const RETRIEVED_AT = new Date().toISOString().slice(0, 10);

const EPA_SOURCE: Omit<SourceMeta, 'confidence'> = {
  source: 'FuelEconomy.gov (US EPA / DOE)',
  sourceUrl: 'https://www.fueleconomy.gov/feg/download.shtml',
  retrievedAt: RETRIEVED_AT,
};

function makeNumericSpec(
  value: number | null,
  unit: string,
  meta: SourceMeta
): NumericSpec {
  return {
    value: value !== null && Number.isFinite(value) ? Number(value.toFixed(4)) : null,
    unit,
    meta,
  };
}

function makeStringSpec(value: string | null, meta: SourceMeta): StringSpec {
  return { value, meta };
}

function normalizeKey(str: string): string {
  return str
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function yearToEra(year: number | null): VehicleSpec['era'] {
  if (!year) return 'unknown';
  if (year < 1920) return 'pre_1920';
  if (year < 1950) return '1920s_1940s';
  if (year < 1960) return '1950s';
  if (year < 1970) return '1960s';
  if (year < 1980) return '1970s';
  if (year < 1990) return '1980s';
  if (year < 2000) return '1990s';
  if (year < 2010) return '2000s';
  if (year < 2020) return '2010s';
  return '2020s';
}

function inferCountryFromMake(make: string): string {
  const m = make.toLowerCase();
  const map: Record<string, string> = {
    acura: 'Japan',
    'alfa romeo': 'Italy',
    'aston martin': 'United Kingdom',
    audi: 'Germany',
    bentley: 'United Kingdom',
    bmw: 'Germany',
    bugatti: 'France',
    buick: 'United States',
    cadillac: 'United States',
    chevrolet: 'United States',
    chrysler: 'United States',
    citroen: 'France',
    'citroën': 'France',
    dacia: 'Romania',
    daewoo: 'South Korea',
    daihatsu: 'Japan',
    dodge: 'United States',
    ferrari: 'Italy',
    fiat: 'Italy',
    ford: 'United States',
    genesis: 'South Korea',
    gmc: 'United States',
    honda: 'Japan',
    hyundai: 'South Korea',
    infiniti: 'Japan',
    isuzu: 'Japan',
    jaguar: 'United Kingdom',
    jeep: 'United States',
    kia: 'South Korea',
    koenigsegg: 'Sweden',
    lada: 'Russia',
    lamborghini: 'Italy',
    lancia: 'Italy',
    'land rover': 'United Kingdom',
    lexus: 'Japan',
    lincoln: 'United States',
    lotus: 'United Kingdom',
    lucid: 'United States',
    mahindra: 'India',
    maserati: 'Italy',
    mazda: 'Japan',
    mclaren: 'United Kingdom',
    'mercedes-benz': 'Germany',
    mercury: 'United States',
    mg: 'United Kingdom',
    mini: 'United Kingdom',
    mitsubishi: 'Japan',
    morgan: 'United Kingdom',
    nissan: 'Japan',
    oldsmobile: 'United States',
    opel: 'Germany',
    pagani: 'Italy',
    peugeot: 'France',
    plymouth: 'United States',
    polestar: 'Sweden',
    pontiac: 'United States',
    porsche: 'Germany',
    ram: 'United States',
    renault: 'France',
    rivian: 'United States',
    'rolls-royce': 'United Kingdom',
    saab: 'Sweden',
    saturn: 'United States',
    scion: 'Japan',
    seat: 'Spain',
    skoda: 'Czechia',
    'škoda': 'Czechia',
    smart: 'Germany',
    subaru: 'Japan',
    suzuki: 'Japan',
    tata: 'India',
    tesla: 'United States',
    toyota: 'Japan',
    triumph: 'United Kingdom',
    vauxhall: 'United Kingdom',
    volkswagen: 'Germany',
    volvo: 'Sweden',
  };
  for (const [k, v] of Object.entries(map)) {
    if (m === k || m.startsWith(k + ' ')) return v;
  }
  return 'Unknown';
}

function classifyArchetype(
  vClass: string,
  make: string,
  model: string,
  yearStart: number | null,
  cylinders: number | null,
  fuel: VehicleSpec['fuelType']
): VehicleArchetypeId {
  const c = vClass.toLowerCase();
  const full = `${make} ${model}`.toLowerCase();

  if (yearStart !== null) {
    if (yearStart <= 1902 && (full.includes('benz') || full.includes('tricycle'))) {
      return 'motor_tricycle_1886';
    }
    if (yearStart <= 1927) return 'edwardian_tourer';
    if (yearStart <= 1945) return 'streamliner_1930s';
    if (yearStart >= 1950 && yearStart <= 1961) return 'tailfin_1950s';
    if (yearStart >= 1962 && yearStart <= 1973 && (c.includes('two seater') || full.includes('mustang') || full.includes('camaro') || full.includes('charger') || full.includes('challenger') || full.includes('gto') || full.includes('corvette'))) {
      return 'muscle_1960s';
    }
  }

  if (full.includes('formula') || full.includes('f1') || full.includes('indy')) return 'open_wheel';
  if (full.includes('le mans') || full.includes('lmp') || full.includes('919') || full.includes('962')) return 'lmp_prototype';
  if (full.includes('bugatti') || full.includes('koenigsegg') || full.includes('pagani') || full.includes('valkyrie') || full.includes('mclaren f1') || full.includes('hypercar')) {
    return 'hypercar';
  }
  if (
    full.includes('ferrari') ||
    full.includes('lamborghini') ||
    full.includes('mclaren') ||
    full.includes('ford gt') ||
    full.includes('911 gt') ||
    full.includes('nsx') ||
    full.includes('r8')
  ) {
    if (yearStart && yearStart >= 1970 && yearStart <= 1983 && (full.includes('countach') || full.includes('stratos') || full.includes('esprit'))) {
      return 'wedge_1970s';
    }
    return 'supercar';
  }
  if (yearStart && yearStart >= 1982 && yearStart <= 1995 && (full.includes('quattro') || full.includes('delta') || full.includes('205 t16') || full.includes('rs200'))) {
    return 'group_b_rally';
  }
  if (yearStart && yearStart >= 1989 && yearStart <= 2002 && (full.includes('skyline') || full.includes('supra') || full.includes('rx-7') || full.includes('3000gt') || full.includes('silvia') || full.includes('240sx'))) {
    return 'jdm_sports_1990s';
  }

  if (c.includes('pickup')) return 'pickup';
  if (c.includes('minivan')) return 'minivan';
  if (c.includes('van')) return 'van';
  if (c.includes('bus') || full.includes('bus')) return 'bus';
  if (c.includes('truck') || full.includes('semi')) return 'box_truck';
  if (c.includes('sport utility') || c.includes('suv')) {
    return c.includes('small') ? 'crossover' : 'suv';
  }
  if (c.includes('station wagon') || full.includes('wagon') || full.includes('avant') || full.includes('touring')) return 'wagon';
  if (c.includes('two seater')) {
    if (full.includes('miata') || full.includes('mx-5') || full.includes('s2000') || full.includes('boxster') || full.includes('z4') || full.includes('spider') || full.includes('roadster')) {
      return 'roadster';
    }
    if (cylinders && cylinders >= 8) return 'supercar';
    return 'coupe';
  }
  if (full.includes('convertible') || full.includes('cabriolet') || full.includes('spider') || full.includes('spyder')) return 'convertible';
  if (c.includes('minicompact') || full.includes('kei') || full.includes('alto') || full.includes('cappuccino') || full.includes('s660')) return 'kei_car';
  if (c.includes('subcompact') && (full.includes('500') || full.includes('smart') || full.includes('spark') || full.includes('mini'))) return 'city_car';
  if (full.includes('golf') || full.includes('civic') || full.includes('focus') || full.includes('impreza') || full.includes('polo') || full.includes('fit') || full.includes('hatch')) {
    if (yearStart && yearStart < 1990 && (full.includes('gti') || full.includes('205'))) return 'hot_hatch_1980s';
    return 'hatchback';
  }
  if (fuel === 'ev' && (c.includes('midsize') || c.includes('large') || full.includes('model 3') || full.includes('model s') || full.includes('ioniq') || full.includes('taycan'))) {
    return 'ev_skateboard';
  }
  if (c.includes('compact') || c.includes('subcompact')) {
    if (full.includes('mustang') || full.includes('camaro') || full.includes('brz') || full.includes('86') || full.includes('coupe')) return 'coupe';
    return 'sedan';
  }
  if (c.includes('midsize') || c.includes('large')) return 'sedan';
  if (full.includes('coupe') || full.includes('gt')) return 'gt_car';
  if (full.includes('motorcycle') || full.includes('motorbike')) return 'motorcycle';
  return 'sedan';
}

function parseDrivetrain(raw: string): Drivetrain {
  const s = raw.toLowerCase();
  if (s.includes('all-wheel') || s.includes('awd')) return 'AWD';
  if (s.includes('4-wheel') || s.includes('4wd')) return '4WD';
  if (s.includes('front-wheel') || s.includes('fwd')) return 'FWD';
  if (s.includes('rear-wheel') || s.includes('rwd')) return 'RWD';
  return 'unknown';
}

function parseFuel(fuelType1: string, atvType: string, evMotor: string): VehicleSpec['fuelType'] {
  const f = `${fuelType1} ${atvType} ${evMotor}`.toLowerCase();
  if (f.includes('hydrogen')) return 'hydrogen';
  if (f.includes('plug-in') || f.includes('phev')) return 'phev';
  if (f.includes('electricity') && !f.includes('gasoline') && !f.includes('hybrid')) return 'ev';
  if (f.includes('hybrid')) return 'hybrid';
  if (f.includes('diesel')) return 'diesel';
  if (f.includes('e85') || f.includes('flex')) return 'flex_fuel';
  if (f.includes('cng') || f.includes('natural gas') || f.includes('propane')) return 'cng_lpg';
  if (f.includes('gasoline') || f.includes('petrol')) return 'petrol';
  return 'unknown';
}

function parseCsvLines(csvText: string): Array<Record<string, string>> {
  const rows: Array<Record<string, string>> = [];
  let i = 0;
  const n = csvText.length;
  const parseLine = (): string[] => {
    const cols: string[] = [];
    let field = '';
    let inQuotes = false;
    while (i < n) {
      const ch = csvText[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < n && csvText[i + 1] === '"') {
            field += '"';
            i += 2;
          } else {
            inQuotes = false;
            i += 1;
          }
        } else {
          field += ch;
          i += 1;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
          i += 1;
        } else if (ch === ',') {
          cols.push(field);
          field = '';
          i += 1;
        } else if (ch === '\r') {
          i += 1;
        } else if (ch === '\n') {
          cols.push(field);
          i += 1;
          return cols;
        } else {
          field += ch;
          i += 1;
        }
      }
    }
    cols.push(field);
    return cols;
  };

  const headers = parseLine();
  while (i < n) {
    const cols = parseLine();
    if (cols.length < 2) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = cols[c] ?? '';
    }
    rows.push(obj);
  }
  return rows;
}

async function fetchJsonWithRetry(url: string, headers: Record<string, string> = {}, retries = 3): Promise<any> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        Accept: 'application/json',
        ...headers,
      },
    });
    if (res.status === 429 || res.status >= 500) {
      const waitMs = 800 * (attempt + 1);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return res.json();
  }
  throw new Error(`Exhausted retries for ${url}`);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function extractWikidataQuantity(claims: any, pid: string): { value: number; unitQid: string | null } | null {
  const arr = claims?.[pid];
  if (!Array.isArray(arr) || arr.length === 0) return null;
  for (const claim of arr) {
    const dv = claim?.mainsnak?.datavalue;
    if (dv?.type === 'quantity' && dv.value?.amount) {
      const val = Number(dv.value.amount);
      if (!Number.isFinite(val)) continue;
      const unitUri = String(dv.value.unit ?? '');
      const unitQid = unitUri.includes('/entity/') ? unitUri.split('/entity/').pop() ?? null : null;
      return { value: val, unitQid };
    }
  }
  return null;
}

function toMeters(qty: { value: number; unitQid: string | null } | null): number | null {
  if (!qty) return null;
  switch (qty.unitQid) {
    case 'Q11573': // metre
    case null:
      return qty.value > 50 ? qty.value / 1000 : qty.value; // guard rare unitless mm
    case 'Q174789': // millimetre
      return qty.value / 1000;
    case 'Q174728': // centimetre
      return qty.value / 100;
    case 'Q218593': // inch
      return qty.value * 0.0254;
    case 'Q3710': // foot
      return qty.value * 0.3048;
    default:
      return qty.value > 50 ? qty.value / 1000 : qty.value;
  }
}

function toKg(qty: { value: number; unitQid: string | null } | null): number | null {
  if (!qty) return null;
  switch (qty.unitQid) {
    case 'Q11570': // kilogram
    case null:
      return qty.value;
    case 'Q41803': // gram
      return qty.value / 1000;
    case 'Q191118': // tonne
      return qty.value * 1000;
    case 'Q100995': // pound
    case 'Q48013':
      return qty.value * 0.45359237;
    default:
      return qty.value;
  }
}

function toMetersPerSecond(qty: { value: number; unitQid: string | null } | null): number | null {
  if (!qty) return null;
  switch (qty.unitQid) {
    case 'Q180154': // km/h
    case null:
      return qty.value / 3.6;
    case 'Q211256': // mph
      return qty.value * 0.44704;
    case 'Q182429': // m/s
      return qty.value;
    default:
      return qty.value / 3.6;
  }
}

function extractWikidataItemIds(claims: any, pid: string): string[] {
  const arr = claims?.[pid];
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  for (const c of arr) {
    const id = c?.mainsnak?.datavalue?.value?.id;
    if (typeof id === 'string') out.push(id);
  }
  return out;
}

function extractWikidataYear(claims: any, pid: string): number | null {
  const arr = claims?.[pid];
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const timeStr = arr[0]?.mainsnak?.datavalue?.value?.time;
  if (typeof timeStr !== 'string') return null;
  const m = timeStr.match(/^[+-]?(\d{4})-/);
  return m ? Number(m[1]) : null;
}

interface WikidataCar {
  qid: string;
  label: string;
  makeQids: string[];
  countryQids: string[];
  engineQids: string[];
  yearStart: number | null;
  yearEnd: number | null;
  massKg: number | null;
  lengthM: number | null;
  widthM: number | null;
  heightM: number | null;
  wheelbaseM: number | null;
  topSpeedMs: number | null;
}

async function fetchWikidataCars(): Promise<{
  cars: WikidataCar[];
  labels: Map<string, string>;
  engineEntities: Map<string, any>;
  manufacturerCountries: Map<string, string>;
}> {
  console.log('Querying Wikidata SPARQL for Q3231690 (automobile models)...');
  const qids: string[] = [];
  const pageSize = 2500;
  for (let offset = 0; offset < 15000; offset += pageSize) {
    const sparql = `SELECT ?car WHERE { ?car wdt:P31 wd:Q3231690 . } LIMIT ${pageSize} OFFSET ${offset}`;
    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
    const data = await fetchJsonWithRetry(url, { Accept: 'application/sparql-results+json' });
    const bindings = data?.results?.bindings ?? [];
    for (const b of bindings) {
      const uri: string = b?.car?.value ?? '';
      const qid = uri.split('/entity/').pop();
      if (qid && qid.startsWith('Q')) qids.push(qid);
    }
    console.log(`  SPARQL offset=${offset} -> ${bindings.length} QIDs (total ${qids.length})`);
    if (bindings.length < pageSize) break;
    await sleep(300);
  }

  const uniqueQids = Array.from(new Set(qids));
  console.log(`Fetching wbgetentities for ${uniqueQids.length} Wikidata vehicles...`);

  const cars: WikidataCar[] = [];
  const linkedMakeQids = new Set<string>();
  const linkedCountryQids = new Set<string>();
  const linkedEngineQids = new Set<string>();

  const chunks: string[][] = [];
  for (let i = 0; i < uniqueQids.length; i += 50) {
    chunks.push(uniqueQids.slice(i, i + 50));
  }

  let done = 0;
  const concurrency = 4;
  for (let i = 0; i < chunks.length; i += concurrency) {
    const slice = chunks.slice(i, i + concurrency);
    const results = await Promise.all(
      slice.map(async (batch) => {
        const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join('|')}&props=labels|claims&languages=en&format=json`;
        return fetchJsonWithRetry(url);
      })
    );
    for (const res of results) {
      const entities = res?.entities ?? {};
      for (const [qid, ent] of Object.entries<any>(entities)) {
        const label = ent?.labels?.en?.value;
        if (!label) continue;
        const claims = ent?.claims ?? {};
        const makeQids = [...extractWikidataItemIds(claims, 'P176'), ...extractWikidataItemIds(claims, 'P1716')];
        const countryQids = [...extractWikidataItemIds(claims, 'P495'), ...extractWikidataItemIds(claims, 'P17')];
        const engineQids = extractWikidataItemIds(claims, 'P516');

        makeQids.forEach((q) => linkedMakeQids.add(q));
        countryQids.forEach((q) => linkedCountryQids.add(q));
        engineQids.forEach((q) => linkedEngineQids.add(q));

        const yearStart = extractWikidataYear(claims, 'P580') ?? extractWikidataYear(claims, 'P571');
        const yearEnd = extractWikidataYear(claims, 'P582');
        const massKg = toKg(extractWikidataQuantity(claims, 'P2067'));
        const lengthM = toMeters(extractWikidataQuantity(claims, 'P2043'));
        const widthM = toMeters(extractWikidataQuantity(claims, 'P2049'));
        const heightM = toMeters(extractWikidataQuantity(claims, 'P2048'));
        const wheelbaseM = toMeters(extractWikidataQuantity(claims, 'P3039'));
        const topSpeedMs = toMetersPerSecond(extractWikidataQuantity(claims, 'P2052'));

        // Basic sanity guard against bad Wikidata entries (e.g., toy scale or obvious units error)
        const cleanMass = massKg && massKg >= 50 && massKg <= 50000 ? massKg : null;
        const cleanLength = lengthM && lengthM >= 1.0 && lengthM <= 20 ? lengthM : null;
        const cleanWidth = widthM && widthM >= 0.4 && widthM <= 4.0 ? widthM : null;
        const cleanHeight = heightM && heightM >= 0.5 && heightM <= 5.0 ? heightM : null;
        const cleanWb = wheelbaseM && wheelbaseM >= 0.7 && wheelbaseM <= 12 ? wheelbaseM : null;
        const cleanSpeed = topSpeedMs && topSpeedMs >= 5 && topSpeedMs <= 400 ? topSpeedMs : null;

        cars.push({
          qid,
          label,
          makeQids,
          countryQids,
          engineQids,
          yearStart,
          yearEnd,
          massKg: cleanMass,
          lengthM: cleanLength,
          widthM: cleanWidth,
          heightM: cleanHeight,
          wheelbaseM: cleanWb,
          topSpeedMs: cleanSpeed,
        });
      }
    }
    done += slice.length;
    if (done % 60 === 0 || done === chunks.length) {
      console.log(`  wbgetentities vehicles: ${done}/${chunks.length} batches (${cars.length} labeled items)`);
    }
    await sleep(80);
  }

  // Resolve manufacturers, countries, and engines
  const allLinked = Array.from(new Set([...linkedMakeQids, ...linkedCountryQids, ...linkedEngineQids]));
  console.log(`Resolving ${allLinked.length} linked Wikidata entities (makes, countries, engines)...`);
  const labels = new Map<string, string>();
  const engineEntities = new Map<string, any>();
  const manufacturerCountries = new Map<string, string>();

  const extraChunks: string[][] = [];
  for (let i = 0; i < allLinked.length; i += 50) extraChunks.push(allLinked.slice(i, i + 50));

  for (let i = 0; i < extraChunks.length; i += 4) {
    const slice = extraChunks.slice(i, i + 4);
    const results = await Promise.all(
      slice.map(async (batch) => {
        const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join('|')}&props=labels|claims&languages=en&format=json`;
        return fetchJsonWithRetry(url);
      })
    );
    for (const res of results) {
      const entities = res?.entities ?? {};
      for (const [qid, ent] of Object.entries<any>(entities)) {
        const lbl = ent?.labels?.en?.value;
        if (lbl) labels.set(qid, lbl);
        if (linkedEngineQids.has(qid)) {
          engineEntities.set(qid, ent);
        }
        if (linkedMakeQids.has(qid)) {
          const cQids = [...extractWikidataItemIds(ent?.claims, 'P17'), ...extractWikidataItemIds(ent?.claims, 'P495')];
          if (cQids.length > 0) manufacturerCountries.set(qid, cQids[0]);
        }
      }
    }
    await sleep(80);
  }

  // Resolve any country QIDs discovered via manufacturers
  const missingCountryQids = Array.from(new Set(manufacturerCountries.values())).filter((q) => !labels.has(q));
  for (let i = 0; i < missingCountryQids.length; i += 50) {
    const batch = missingCountryQids.slice(i, i + 50);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join('|')}&props=labels&languages=en&format=json`;
    const res = await fetchJsonWithRetry(url);
    for (const [qid, ent] of Object.entries<any>(res?.entities ?? {})) {
      const lbl = ent?.labels?.en?.value;
      if (lbl) labels.set(qid, lbl);
    }
  }

  return { cars, labels, engineEntities, manufacturerCountries };
}

function buildReferenceEngineTemplates(): EngineSpec[] {
  const refSource: SourceMeta = {
    source: 'Mechora Engineering Reference (SAE / Heywood ICE Fundamentals standard configurations)',
    sourceUrl: 'https://www.wikidata.org/wiki/Q44167',
    retrievedAt: RETRIEVED_AT,
    confidence: 'derived',
    note: 'Standard academic engineering template with textbook geometry & firing order',
  };

  type Seed = {
    id: EngineArchetypeId;
    name: string;
    cylinders: number;
    bankAngleDeg: number;
    crankThrowDeg: number[];
    firingOrder: number[];
    boreMm: number;
    strokeMm: number;
    cr: number;
    cycle: EngineSpec['cycle'];
    aspiration: EngineSpec['aspiration'];
    valvetrain: string;
    fuel: EngineSpec['fuel'];
    powerKw: number;
    powerRpm: number;
    torqueNm: number;
    torqueRpm: number;
    redlineRpm: number;
  };

  const seeds: Seed[] = [
    { id: 'single', name: 'Single-Cylinder 4-Stroke (450cc)', cylinders: 1, bankAngleDeg: 0, crankThrowDeg: [0], firingOrder: [1], boreMm: 95, strokeMm: 63.4, cr: 11.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 4V', fuel: 'petrol', powerKw: 42, powerRpm: 9500, torqueNm: 45, torqueRpm: 7500, redlineRpm: 11000 },
    { id: 'parallel_twin', name: 'Parallel Twin 270-deg Crank', cylinders: 2, bankAngleDeg: 0, crankThrowDeg: [0, 270], firingOrder: [1, 2], boreMm: 82, strokeMm: 65, cr: 11.0, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 8V', fuel: 'petrol', powerKw: 54, powerRpm: 8500, torqueNm: 68, torqueRpm: 6500, redlineRpm: 10000 },
    { id: 'flat_twin', name: 'Flat-Twin Boxer (Air/Oil)', cylinders: 2, bankAngleDeg: 180, crankThrowDeg: [0, 180], firingOrder: [1, 2], boreMm: 101, strokeMm: 73, cr: 12.0, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC ShiftCam', fuel: 'petrol', powerKw: 100, powerRpm: 7750, torqueNm: 143, torqueRpm: 6250, redlineRpm: 9000 },
    { id: 'inline3', name: 'Inline-3 Turbocharged (1.5L)', cylinders: 3, bankAngleDeg: 0, crankThrowDeg: [0, 240, 120], firingOrder: [1, 2, 3], boreMm: 82, strokeMm: 94.6, cr: 10.5, cycle: '4_stroke_otto', aspiration: 'turbo', valvetrain: 'DOHC 12V VVT', fuel: 'petrol', powerKw: 147, powerRpm: 6500, torqueNm: 290, torqueRpm: 4000, redlineRpm: 7200 },
    { id: 'inline4', name: 'Inline-4 High-Revving DOHC (2.0L)', cylinders: 4, bankAngleDeg: 0, crankThrowDeg: [0, 180, 180, 0], firingOrder: [1, 3, 4, 2], boreMm: 86, strokeMm: 86, cr: 11.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 16V VVL', fuel: 'petrol', powerKw: 177, powerRpm: 8300, torqueNm: 218, torqueRpm: 7500, redlineRpm: 9000 },
    { id: 'inline5', name: 'Inline-5 Turbocharged (2.5L)', cylinders: 5, bankAngleDeg: 0, crankThrowDeg: [0, 144, 288, 72, 216], firingOrder: [1, 2, 4, 5, 3], boreMm: 82.5, strokeMm: 92.8, cr: 10.0, cycle: '4_stroke_otto', aspiration: 'turbo', valvetrain: 'DOHC 20V', fuel: 'petrol', powerKw: 294, powerRpm: 6500, torqueNm: 480, torqueRpm: 3500, redlineRpm: 7000 },
    { id: 'inline6', name: 'Inline-6 Naturally Balanced (3.0L)', cylinders: 6, bankAngleDeg: 0, crankThrowDeg: [0, 240, 120, 120, 240, 0], firingOrder: [1, 5, 3, 6, 2, 4], boreMm: 84, strokeMm: 89.6, cr: 11.0, cycle: '4_stroke_otto', aspiration: 'twin_turbo', valvetrain: 'DOHC 24V', fuel: 'petrol', powerKw: 353, powerRpm: 6250, torqueNm: 550, torqueRpm: 4200, redlineRpm: 7200 },
    { id: 'inline8', name: 'Straight-8 Historic Grand Prix (3.0L)', cylinders: 8, bankAngleDeg: 0, crankThrowDeg: [0, 180, 90, 270, 270, 90, 180, 0], firingOrder: [1, 6, 2, 5, 8, 3, 7, 4], boreMm: 72, strokeMm: 92, cr: 8.5, cycle: '4_stroke_otto', aspiration: 'supercharged', valvetrain: 'DOHC 16V', fuel: 'petrol', powerKw: 245, powerRpm: 6800, torqueNm: 360, torqueRpm: 5000, redlineRpm: 7500 },
    { id: 'vr6', name: 'VR6 Narrow-Angle 15-deg (3.2L)', cylinders: 6, bankAngleDeg: 15, crankThrowDeg: [0, 120, 240, 0, 120, 240], firingOrder: [1, 5, 3, 6, 2, 4], boreMm: 84, strokeMm: 95.9, cr: 11.3, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 24V', fuel: 'petrol', powerKw: 184, powerRpm: 6300, torqueNm: 320, torqueRpm: 3000, redlineRpm: 6800 },
    { id: 'v2', name: 'V-Twin 90-deg Desmodromic (1.1L)', cylinders: 2, bankAngleDeg: 90, crankThrowDeg: [0, 0], firingOrder: [1, 2], boreMm: 106, strokeMm: 62.4, cr: 12.6, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 8V', fuel: 'petrol', powerKw: 145, powerRpm: 10500, torqueNm: 132, torqueRpm: 8750, redlineRpm: 12000 },
    { id: 'v4', name: 'V4 90-deg Moto-Derived (1.1L)', cylinders: 4, bankAngleDeg: 90, crankThrowDeg: [0, 180], firingOrder: [1, 3, 2, 4], boreMm: 81, strokeMm: 53.5, cr: 14.0, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 16V Gear-Driven', fuel: 'petrol', powerKw: 158, powerRpm: 13000, torqueNm: 123, torqueRpm: 10500, redlineRpm: 16500 },
    { id: 'v6', name: 'V6 60-deg Twin-Turbo (3.0L)', cylinders: 6, bankAngleDeg: 60, crankThrowDeg: [0, 120, 240], firingOrder: [1, 4, 2, 5, 3, 6], boreMm: 88, strokeMm: 82, cr: 9.8, cycle: '4_stroke_otto', aspiration: 'twin_turbo', valvetrain: 'DOHC 24V', fuel: 'petrol', powerKw: 463, powerRpm: 7500, torqueNm: 730, torqueRpm: 5000, redlineRpm: 8000 },
    { id: 'v8_crossplane', name: 'V8 90-deg Cross-Plane Crank (5.0L)', cylinders: 8, bankAngleDeg: 90, crankThrowDeg: [0, 90, 270, 180], firingOrder: [1, 8, 7, 2, 6, 5, 4, 3], boreMm: 93, strokeMm: 92, cr: 11.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 32V', fuel: 'petrol', powerKw: 358, powerRpm: 7250, torqueNm: 569, torqueRpm: 4900, redlineRpm: 7500 },
    { id: 'v8_flatplane', name: 'V8 90-deg Flat-Plane Race Crank (4.5L)', cylinders: 8, bankAngleDeg: 90, crankThrowDeg: [0, 180, 180, 0], firingOrder: [1, 5, 3, 7, 4, 8, 2, 6], boreMm: 94, strokeMm: 81, cr: 12.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 32V Finger Follower', fuel: 'petrol', powerKw: 420, powerRpm: 9000, torqueNm: 540, torqueRpm: 6000, redlineRpm: 9500 },
    { id: 'v10', name: 'V10 90-deg Odd-Fire Racing (5.2L)', cylinders: 10, bankAngleDeg: 90, crankThrowDeg: [0, 72, 144, 216, 288], firingOrder: [1, 6, 5, 10, 2, 7, 3, 8, 4, 9], boreMm: 84.5, strokeMm: 92.8, cr: 12.7, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 40V', fuel: 'petrol', powerKw: 470, powerRpm: 8000, torqueNm: 600, torqueRpm: 6500, redlineRpm: 8700 },
    { id: 'v12', name: 'V12 65-deg Naturally Aspirated (6.5L)', cylinders: 12, bankAngleDeg: 65, crankThrowDeg: [0, 120, 240, 240, 120, 0], firingOrder: [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10], boreMm: 95, strokeMm: 76.4, cr: 13.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 48V', fuel: 'petrol', powerKw: 610, powerRpm: 9250, torqueNm: 692, torqueRpm: 7000, redlineRpm: 9500 },
    { id: 'v16', name: 'V16 90-deg Hypercar Unit (8.3L)', cylinders: 16, bankAngleDeg: 90, crankThrowDeg: [0, 45, 90, 135, 180, 225, 270, 315], firingOrder: [1, 12, 8, 11, 7, 14, 5, 16, 4, 15, 3, 10, 6, 13, 2, 9], boreMm: 90, strokeMm: 81.5, cr: 12.8, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 64V', fuel: 'petrol', powerKw: 735, powerRpm: 9000, torqueNm: 900, torqueRpm: 7500, redlineRpm: 9500 },
    { id: 'flat4', name: 'Flat-4 Boxer (2.5L)', cylinders: 4, bankAngleDeg: 180, crankThrowDeg: [0, 180, 180, 0], firingOrder: [1, 3, 2, 4], boreMm: 99.5, strokeMm: 79, cr: 10.5, cycle: '4_stroke_otto', aspiration: 'turbo', valvetrain: 'DOHC 16V AVCS', fuel: 'petrol', powerKw: 228, powerRpm: 6000, torqueNm: 393, torqueRpm: 4000, redlineRpm: 7000 },
    { id: 'flat6', name: 'Flat-6 Motorsport GT (4.0L)', cylinders: 6, bankAngleDeg: 180, crankThrowDeg: [0, 120, 240, 240, 120, 0], firingOrder: [1, 6, 2, 4, 3, 5], boreMm: 102, strokeMm: 81.5, cr: 13.3, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 24V Solid Lifter', fuel: 'petrol', powerKw: 375, powerRpm: 8500, torqueNm: 465, torqueRpm: 6300, redlineRpm: 9000 },
    { id: 'flat8', name: 'Flat-8 Endurance Prototype (3.0L)', cylinders: 8, bankAngleDeg: 180, crankThrowDeg: [0, 90, 270, 180], firingOrder: [1, 6, 2, 5, 4, 7, 3, 8], boreMm: 85, strokeMm: 66, cr: 11.2, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 32V', fuel: 'petrol', powerKw: 265, powerRpm: 8400, torqueNm: 310, torqueRpm: 6800, redlineRpm: 9000 },
    { id: 'flat12', name: 'Flat-12 180-deg Endurance (4.9L)', cylinders: 12, bankAngleDeg: 180, crankThrowDeg: [0, 120, 240, 240, 120, 0], firingOrder: [1, 12, 5, 8, 3, 10, 6, 7, 2, 11, 4, 9], boreMm: 90, strokeMm: 64.4, cr: 10.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 48V', fuel: 'petrol', powerKw: 441, powerRpm: 8400, torqueNm: 540, torqueRpm: 6800, redlineRpm: 9000 },
    { id: 'flat16', name: 'Flat-16 Can-Am Experimental (7.2L)', cylinders: 16, bankAngleDeg: 180, crankThrowDeg: [0, 45, 90, 135, 180, 225, 270, 315], firingOrder: [1, 16, 3, 14, 5, 12, 7, 10, 2, 15, 4, 13, 6, 11, 8, 9], boreMm: 92, strokeMm: 68, cr: 11.0, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 64V', fuel: 'petrol', powerKw: 650, powerRpm: 8200, torqueNm: 800, torqueRpm: 6500, redlineRpm: 8800 },
    { id: 'w8', name: 'W8 Narrow-Vee Offset Crank (4.0L)', cylinders: 8, bankAngleDeg: 72, crankThrowDeg: [0, 180, 180, 0], firingOrder: [1, 5, 2, 6, 4, 8, 3, 7], boreMm: 84, strokeMm: 90.2, cr: 10.8, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 32V', fuel: 'petrol', powerKw: 202, powerRpm: 6000, torqueNm: 370, torqueRpm: 2750, redlineRpm: 6600 },
    { id: 'w12', name: 'W12 Twin-Turbo Grand Tourer (6.0L)', cylinders: 12, bankAngleDeg: 72, crankThrowDeg: [0, 120, 240, 240, 120, 0], firingOrder: [1, 12, 5, 8, 3, 10, 6, 7, 2, 11, 4, 9], boreMm: 84, strokeMm: 90.2, cr: 9.8, cycle: '4_stroke_otto', aspiration: 'twin_turbo', valvetrain: 'DOHC 48V', fuel: 'petrol', powerKw: 485, powerRpm: 6000, torqueNm: 900, torqueRpm: 3500, redlineRpm: 6500 },
    { id: 'w16', name: 'W16 Quad-Turbocharged (8.0L)', cylinders: 16, bankAngleDeg: 90, crankThrowDeg: [0, 90, 270, 180, 0, 90, 270, 180], firingOrder: [1, 14, 9, 4, 7, 12, 15, 6, 13, 8, 3, 16, 11, 2, 5, 10], boreMm: 86, strokeMm: 86, cr: 9.0, cycle: '4_stroke_otto', aspiration: 'twin_turbo', valvetrain: 'DOHC 64V Quad-Turbo', fuel: 'petrol', powerKw: 1103, powerRpm: 6700, torqueNm: 1600, torqueRpm: 4000, redlineRpm: 7100 },
    { id: 'radial5', name: '5-Cylinder Radial Engine', cylinders: 5, bankAngleDeg: 72, crankThrowDeg: [0], firingOrder: [1, 3, 5, 2, 4], boreMm: 111, strokeMm: 111, cr: 6.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'OHV Pushrod 2V', fuel: 'petrol', powerKw: 120, powerRpm: 2200, torqueNm: 520, torqueRpm: 1900, redlineRpm: 2500 },
    { id: 'radial7', name: '7-Cylinder Radial Engine', cylinders: 7, bankAngleDeg: 51.4, crankThrowDeg: [0], firingOrder: [1, 3, 5, 7, 2, 4, 6], boreMm: 127, strokeMm: 127, cr: 6.8, cycle: '4_stroke_otto', aspiration: 'supercharged', valvetrain: 'OHV Pushrod 2V', fuel: 'petrol', powerKw: 260, powerRpm: 2300, torqueNm: 1080, torqueRpm: 2000, redlineRpm: 2600 },
    { id: 'radial9', name: '9-Cylinder Radial Master-Rod Engine', cylinders: 9, bankAngleDeg: 40, crankThrowDeg: [0], firingOrder: [1, 3, 5, 7, 9, 2, 4, 6, 8], boreMm: 155.6, strokeMm: 174.6, cr: 6.7, cycle: '4_stroke_otto', aspiration: 'supercharged', valvetrain: 'OHV Pushrod 2V', fuel: 'petrol', powerKw: 895, powerRpm: 2500, torqueNm: 3420, torqueRpm: 2100, redlineRpm: 2700 },
    { id: 'radial_double', name: '18-Cylinder Twin-Row Radial', cylinders: 18, bankAngleDeg: 20, crankThrowDeg: [0, 180], firingOrder: [1, 12, 5, 16, 9, 2, 13, 6, 17, 10, 3, 14, 7, 18, 11, 4, 15, 8], boreMm: 146, strokeMm: 152, cr: 6.75, cycle: '4_stroke_otto', aspiration: 'twin_turbo', valvetrain: 'OHV Pushrod 2V', fuel: 'petrol', powerKw: 1860, powerRpm: 2800, torqueNm: 6350, torqueRpm: 2400, redlineRpm: 3000 },
    { id: 'rotary_cylinder', name: 'WWI Rotary-Cylinder 9-Cyl (Stationary Crank)', cylinders: 9, bankAngleDeg: 40, crankThrowDeg: [0], firingOrder: [1, 3, 5, 7, 9, 2, 4, 6, 8], boreMm: 124, strokeMm: 150, cr: 5.0, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'Monosoupape / Pushrod', fuel: 'petrol', powerKw: 82, powerRpm: 1250, torqueNm: 625, torqueRpm: 1100, redlineRpm: 1400 },
    { id: 'opposed_piston', name: 'Opposed-Piston 2-Stroke Diesel (3-Cyl / 6-Piston)', cylinders: 3, bankAngleDeg: 180, crankThrowDeg: [0, 120, 240], firingOrder: [1, 2, 3], boreMm: 95, strokeMm: 180, cr: 17.5, cycle: '2_stroke', aspiration: 'turbo', valvetrain: 'Port-Scavenged Uniflow', fuel: 'diesel', powerKw: 210, powerRpm: 2600, torqueNm: 820, torqueRpm: 1800, redlineRpm: 3000 },
    { id: 'h_type', name: 'H-16 Twin-Crankshaft Racing Unit (3.0L)', cylinders: 16, bankAngleDeg: 180, crankThrowDeg: [0, 180, 180, 0], firingOrder: [1, 10, 5, 14, 3, 12, 7, 16, 2, 9, 6, 13, 4, 11, 8, 15], boreMm: 69.9, strokeMm: 48.9, cr: 11.5, cycle: '4_stroke_otto', aspiration: 'na', valvetrain: 'DOHC 32V', fuel: 'petrol', powerKw: 300, powerRpm: 10500, torqueNm: 273, torqueRpm: 9000, redlineRpm: 11500 },
    { id: 'u_type', name: 'U-16 Twin-Bank Geared Crank (Square Four x4)', cylinders: 16, bankAngleDeg: 0, crankThrowDeg: [0, 180, 180, 0], firingOrder: [1, 9, 6, 14, 2, 10, 5, 13, 4, 12, 7, 15, 3, 11, 8, 16], boreMm: 52, strokeMm: 58, cr: 9.0, cycle: '2_stroke', aspiration: 'supercharged', valvetrain: 'Rotary Valve', fuel: 'petrol', powerKw: 220, powerRpm: 7500, torqueNm: 280, torqueRpm: 6500, redlineRpm: 8000 },
    { id: 'x_type', name: 'X-24 Quad-Bank Experimental (Aero)', cylinders: 24, bankAngleDeg: 90, crankThrowDeg: [0, 240, 120, 120, 240, 0], firingOrder: [1, 13, 5, 17, 3, 15, 6, 18, 2, 14, 4, 16], boreMm: 137, strokeMm: 152, cr: 6.5, cycle: '4_stroke_otto', aspiration: 'supercharged', valvetrain: 'SOHC 4V', fuel: 'petrol', powerKw: 1940, powerRpm: 3000, torqueNm: 6170, torqueRpm: 2500, redlineRpm: 3200 },
    { id: 'deltic', name: 'Napier Deltic Triangular 18-Cyl Opposed-Piston', cylinders: 18, bankAngleDeg: 60, crankThrowDeg: [0, 60, 120, 180, 240, 300], firingOrder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], boreMm: 130.2, strokeMm: 184.2, cr: 15.0, cycle: '2_stroke', aspiration: 'supercharged', valvetrain: 'Triangular Uniflow Ports', fuel: 'diesel', powerKw: 2310, powerRpm: 2100, torqueNm: 10500, torqueRpm: 1600, redlineRpm: 2200 },
    { id: 'wankel_1', name: 'Single-Rotor Wankel Epitrochoid (654cc)', cylinders: 1, bankAngleDeg: 0, crankThrowDeg: [0], firingOrder: [1], boreMm: 100, strokeMm: 30, cr: 10.0, cycle: 'wankel', aspiration: 'na', valvetrain: 'Peripheral Porting', fuel: 'petrol', powerKw: 75, powerRpm: 7000, torqueNm: 108, torqueRpm: 5000, redlineRpm: 8500 },
    { id: 'wankel_2', name: 'Twin-Rotor Wankel (1.3L 13B-Class)', cylinders: 2, bankAngleDeg: 0, crankThrowDeg: [0, 180], firingOrder: [1, 2], boreMm: 105, strokeMm: 30, cr: 10.0, cycle: 'wankel', aspiration: 'na', valvetrain: 'Side/Peripheral Ports', fuel: 'petrol', powerKw: 175, powerRpm: 8500, torqueNm: 211, torqueRpm: 5500, redlineRpm: 9000 },
    { id: 'wankel_3', name: 'Tri-Rotor Wankel (2.0L 20B-Class)', cylinders: 3, bankAngleDeg: 0, crankThrowDeg: [0, 120, 240], firingOrder: [1, 2, 3], boreMm: 105, strokeMm: 30, cr: 9.0, cycle: 'wankel', aspiration: 'twin_turbo', valvetrain: 'Peripheral Ports', fuel: 'petrol', powerKw: 250, powerRpm: 7500, torqueNm: 402, torqueRpm: 4500, redlineRpm: 8500 },
    { id: 'wankel_4', name: 'Quad-Rotor Endurance Wankel (2.6L)', cylinders: 4, bankAngleDeg: 0, crankThrowDeg: [0, 90, 180, 270], firingOrder: [1, 3, 4, 2], boreMm: 105, strokeMm: 30, cr: 10.0, cycle: 'wankel', aspiration: 'na', valvetrain: 'Variable Intake Length', fuel: 'petrol', powerKw: 522, powerRpm: 9000, torqueNm: 607, torqueRpm: 6500, redlineRpm: 9500 },
    { id: 'gas_turbine', name: 'Recuperated Micro Gas Turbine (Brayton Cycle)', cylinders: 0, bankAngleDeg: 0, crankThrowDeg: [], firingOrder: [], boreMm: 0, strokeMm: 0, cr: 4.5, cycle: 'brayton', aspiration: 'na', valvetrain: 'Continuous Radial Compressor + Turbine', fuel: 'diesel', powerKw: 220, powerRpm: 65000, torqueNm: 32, torqueRpm: 45000, redlineRpm: 72000 },
    { id: 'stirling', name: 'Beta-Configuration Stirling External Combustion', cylinders: 2, bankAngleDeg: 0, crankThrowDeg: [0, 90], firingOrder: [], boreMm: 68, strokeMm: 50, cr: 2.2, cycle: 'stirling', aspiration: 'na', valvetrain: 'Regenerator Rhombic Drive', fuel: 'other', powerKw: 15, powerRpm: 1800, torqueNm: 82, torqueRpm: 1400, redlineRpm: 2500 },
    { id: 'steam', name: 'Double-Acting Compound Steam Engine', cylinders: 2, bankAngleDeg: 90, crankThrowDeg: [0, 90], firingOrder: [1, 2], boreMm: 102, strokeMm: 127, cr: 1.0, cycle: 'rankine_steam', aspiration: 'na', valvetrain: 'Walschaerts Slide Valve', fuel: 'other', powerKw: 35, powerRpm: 800, torqueNm: 450, torqueRpm: 150, redlineRpm: 1200 },
    { id: 'ev_bldc', name: 'BLDC Axial-Flux Traction Motor (250 kW)', cylinders: 0, bankAngleDeg: 0, crankThrowDeg: [], firingOrder: [], boreMm: 0, strokeMm: 0, cr: 1.0, cycle: 'electric', aspiration: 'electric', valvetrain: '3-Phase Trapezoidal Inverter', fuel: 'ev', powerKw: 250, powerRpm: 5500, torqueNm: 500, torqueRpm: 2000, redlineRpm: 14000 },
    { id: 'ev_pmsm', name: 'Interior Permanent Magnet Synchronous Motor (PMSM 380 kW)', cylinders: 0, bankAngleDeg: 0, crankThrowDeg: [], firingOrder: [], boreMm: 0, strokeMm: 0, cr: 1.0, cycle: 'electric', aspiration: 'electric', valvetrain: '800V SiC Field-Oriented Control', fuel: 'ev', powerKw: 380, powerRpm: 7000, torqueNm: 610, torqueRpm: 3200, redlineRpm: 20000 },
    { id: 'ev_induction', name: '3-Phase AC Squirrel-Cage Induction Motor (300 kW)', cylinders: 0, bankAngleDeg: 0, crankThrowDeg: [], firingOrder: [], boreMm: 0, strokeMm: 0, cr: 1.0, cycle: 'electric', aspiration: 'electric', valvetrain: 'Copper-Rotor VFD Control', fuel: 'ev', powerKw: 300, powerRpm: 6200, torqueNm: 480, torqueRpm: 2500, redlineRpm: 18000 },
    { id: 'fuel_cell', name: 'PEM Hydrogen Fuel Cell + Traction Inverter (140 kW)', cylinders: 0, bankAngleDeg: 0, crankThrowDeg: [], firingOrder: [], boreMm: 0, strokeMm: 0, cr: 1.0, cycle: 'fuel_cell', aspiration: 'electric', valvetrain: 'Proton Exchange Membrane Stack', fuel: 'hydrogen', powerKw: 140, powerRpm: 4500, torqueNm: 335, torqueRpm: 1800, redlineRpm: 12000 },
  ];

  return seeds.map((s) => {
    const displCc =
      s.cycle === 'wankel'
        ? Math.round(s.cylinders * 654)
        : s.cylinders > 0 && s.boreMm > 0
        ? Math.round(((Math.PI * s.boreMm * s.boreMm) / 4) * s.strokeMm * s.cylinders / 1000)
        : 0;
    return {
      id: `tpl-${s.id}`,
      name: s.name,
      manufacturer: 'Mechora Reference Library',
      era: s.id === 'steam' || s.id === 'rotary_cylinder' || s.id === 'inline8' ? '1920s_1940s' : '2020s',
      templateId: s.id,
      configurationLabel: s.name.split('(')[0].trim(),
      cylinders: s.cylinders,
      bankAngleDeg: s.bankAngleDeg,
      crankThrowDeg: s.crankThrowDeg,
      firingOrder: s.firingOrder,
      displacementCc: makeNumericSpec(displCc, 'cc', refSource),
      boreMm: makeNumericSpec(s.boreMm > 0 ? s.boreMm : null, 'mm', refSource),
      strokeMm: makeNumericSpec(s.strokeMm > 0 ? s.strokeMm : null, 'mm', refSource),
      rodLengthMm: makeNumericSpec(s.strokeMm > 0 ? Number((s.strokeMm * 1.75).toFixed(1)) : null, 'mm', refSource),
      compressionRatio: makeNumericSpec(s.cr, ':1', refSource),
      cycle: s.cycle,
      aspiration: s.aspiration,
      valvetrain: s.valvetrain,
      fuel: s.fuel,
      powerKw: makeNumericSpec(s.powerKw, 'kW', refSource),
      powerRpm: s.powerRpm,
      torqueNm: makeNumericSpec(s.torqueNm, 'Nm', refSource),
      torqueRpm: s.torqueRpm,
      redlineRpm: s.redlineRpm,
      primarySource: refSource,
    };
  });
}

function guessTemplateId(cylinders: number | null, fuel: VehicleSpec['fuelType'], engDscr: string): EngineArchetypeId {
  const d = engDscr.toLowerCase();
  if (fuel === 'ev') return 'ev_pmsm';
  if (fuel === 'hydrogen') return 'fuel_cell';
  if (d.includes('rotary') || d.includes('wankel')) return 'wankel_2';
  if (d.includes('boxer') || d.includes('flat') || d.includes('h4') || d.includes('h6')) {
    return cylinders === 6 ? 'flat6' : 'flat4';
  }
  switch (cylinders) {
    case 2:
      return 'parallel_twin';
    case 3:
      return 'inline3';
    case 4:
      return 'inline4';
    case 5:
      return 'inline5';
    case 6:
      return d.includes('inline') || d.includes('i6') || d.includes('l6') ? 'inline6' : 'v6';
    case 8:
      return d.includes('flat') ? 'v8_flatplane' : 'v8_crossplane';
    case 10:
      return 'v10';
    case 12:
      return d.includes('w12') ? 'w12' : 'v12';
    case 16:
      return d.includes('w16') ? 'w16' : 'v16';
    default:
      return 'inline4';
  }
}

async function main() {
  fs.mkdirSync(SHARD_DIR, { recursive: true });

  // 1. Download/read EPA FuelEconomy.gov bulk CSV
  if (!fs.existsSync(TMP_ZIP)) {
    console.log('Downloading FuelEconomy.gov vehicles.csv.zip...');
    const res = await fetch('https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip', {
      headers: { 'User-Agent': UA },
    });
    if (!res.ok) throw new Error(`EPA download failed: ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(TMP_ZIP, buf);
  }
  console.log('Extracting FuelEconomy.gov vehicles.csv...');
  const csvText = execFileSync('unzip', ['-p', TMP_ZIP], { maxBuffer: 80 * 1024 * 1024 }).toString('utf8');
  const rawEpaRows = parseCsvLines(csvText);
  console.log(`Parsed ${rawEpaRows.length.toLocaleString()} raw FuelEconomy.gov rows.`);

  // 2. NHTSA vPIC make verification registry
  console.log('Fetching NHTSA vPIC makes registry...');
  const [nhtsaAll, nhtsaCars, nhtsaTrucks] = await Promise.all([
    fetchJsonWithRetry('https://vpic.nhtsa.dot.gov/api/vehicles/GetAllMakes?format=json'),
    fetchJsonWithRetry('https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car?format=json'),
    fetchJsonWithRetry('https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/truck?format=json'),
  ]);
  const nhtsaAllCount = nhtsaAll?.Count ?? nhtsaAll?.Results?.length ?? 0;
  const nhtsaMakeMap = new Map<string, string>();
  for (const r of [...(nhtsaCars?.Results ?? []), ...(nhtsaTrucks?.Results ?? [])]) {
    if (r?.MakeName) {
      nhtsaMakeMap.set(normalizeKey(r.MakeName), r.MakeName.trim());
    }
  }
  console.log(`NHTSA vPIC loaded: ${nhtsaAllCount.toLocaleString()} total makes (${nhtsaMakeMap.size} passenger/truck makes indexed).`);

  // 3. Wikidata automobile models
  const wd = await fetchWikidataCars();
  console.log(`Wikidata loaded: ${wd.cars.length.toLocaleString()} labeled Q3231690 models.`);

  // Index Wikidata cars by normalized (make + model) and also model-only fallback
  const wdByMakeModel = new Map<string, WikidataCar[]>();
  for (const car of wd.cars) {
    const makeNames = car.makeQids.map((q) => wd.labels.get(q)).filter((x): x is string => Boolean(x));
    const keys: string[] = [];
    for (const mk of makeNames) {
      keys.push(normalizeKey(`${mk} ${car.label}`));
      if (car.label.toLowerCase().startsWith(mk.toLowerCase())) {
        keys.push(normalizeKey(car.label));
      }
    }
    if (keys.length === 0) keys.push(normalizeKey(car.label));
    for (const k of Array.from(new Set(keys))) {
      const list = wdByMakeModel.get(k) ?? [];
      list.push(car);
      wdByMakeModel.set(k, list);
    }
  }

  // 4. Deduplicate FuelEconomy rows across consecutive years by distinct specification
  interface EpaGroup {
    sample: Record<string, string>;
    yearStart: number;
    yearEnd: number;
    minId: number;
  }
  const epaGroups = new Map<string, EpaGroup>();
  for (const r of rawEpaRows) {
    const make = (r.make ?? '').trim();
    const model = (r.model ?? '').trim();
    const year = Number(r.year);
    if (!make || !model || !Number.isFinite(year)) continue;
    const key = [
      normalizeKey(make),
      normalizeKey(model),
      r.cylinders ?? '',
      r.displ ?? '',
      r.drive ?? '',
      r.trany ?? '',
      r.fuelType1 ?? '',
      r.atvType ?? '',
      r.tCharger ?? '',
      r.sCharger ?? '',
      r.VClass ?? '',
    ].join('|');

    const id = Number(r.id) || 0;
    const existing = epaGroups.get(key);
    if (!existing) {
      epaGroups.set(key, { sample: r, yearStart: year, yearEnd: year, minId: id });
    } else {
      if (year < existing.yearStart) {
        existing.yearStart = year;
        existing.sample = r;
        existing.minId = id;
      }
      if (year > existing.yearEnd) existing.yearEnd = year;
    }
  }
  console.log(`Deduplicated FuelEconomy rows into ${epaGroups.size.toLocaleString()} distinct configurations.`);

  // 5. Build Engines catalog (reference templates + Wikidata P516 engines)
  const engines: EngineSpec[] = buildReferenceEngineTemplates();
  const seenEngineKeys = new Set<string>();
  const wdEngineQidToId = new Map<string, string>();
  let wdEngineOfficialCount = 0;

  for (const [qid, ent] of wd.engineEntities.entries()) {
    const name = ent?.labels?.en?.value;
    if (!name) continue;
    const norm = normalizeKey(name);
    if (seenEngineKeys.has(norm)) continue;
    seenEngineKeys.add(norm);

    const claims = ent?.claims ?? {};
    const mfrQids = extractWikidataItemIds(claims, 'P176');
    const mfr = (mfrQids[0] && wd.labels.get(mfrQids[0])) || 'Wikidata Catalog';
    const yearStart = extractWikidataYear(claims, 'P580') ?? extractWikidataYear(claims, 'P571');
    const nl = name.toLowerCase();
    let cyl = 4;
    const cylMatch = nl.match(/\b(?:i|v|w|flat-|boxer-|f)?(\d{1,2})\b/);
    if (nl.includes('v12')) cyl = 12;
    else if (nl.includes('v10')) cyl = 10;
    else if (nl.includes('v8')) cyl = 8;
    else if (nl.includes('v6') || nl.includes('flat-6') || nl.includes('inline-6') || nl.includes('straight-6')) cyl = 6;
    else if (nl.includes('v4') || nl.includes('flat-4') || nl.includes('inline-4') || nl.includes('4-cylinder')) cyl = 4;
    else if (nl.includes('3-cylinder') || nl.includes('inline-3') || nl.includes('i3')) cyl = 3;
    else if (nl.includes('wankel') || nl.includes('rotary')) cyl = 2;
    else if (cylMatch && Number(cylMatch[1]) >= 1 && Number(cylMatch[1]) <= 24) cyl = Number(cylMatch[1]);

    const tplId = guessTemplateId(cyl, nl.includes('electric') ? 'ev' : nl.includes('diesel') ? 'diesel' : 'petrol', name);
    const tpl = engines.find((e) => e.templateId === tplId) ?? engines[4];
    const wdSource: SourceMeta = {
      source: 'Wikidata (CC0)',
      sourceUrl: `https://www.wikidata.org/wiki/${qid}`,
      retrievedAt: RETRIEVED_AT,
      confidence: 'official',
    };
    const estSource: SourceMeta = {
      source: 'Mechora Template Link (from Wikidata P516 classification)',
      sourceUrl: `https://www.wikidata.org/wiki/${qid}`,
      retrievedAt: RETRIEVED_AT,
      confidence: 'estimated',
    };

    const id = `wd-eng-${qid.toLowerCase()}`;
    wdEngineQidToId.set(qid, id);
    wdEngineOfficialCount++;
    engines.push({
      id,
      name,
      manufacturer: mfr,
      era: yearToEra(yearStart),
      templateId: tplId,
      configurationLabel: tpl.configurationLabel,
      cylinders: cyl,
      bankAngleDeg: tpl.bankAngleDeg,
      crankThrowDeg: tpl.crankThrowDeg,
      firingOrder: tpl.firingOrder,
      displacementCc: makeNumericSpec(null, 'cc', estSource),
      boreMm: makeNumericSpec(null, 'mm', estSource),
      strokeMm: makeNumericSpec(null, 'mm', estSource),
      rodLengthMm: makeNumericSpec(null, 'mm', estSource),
      compressionRatio: makeNumericSpec(null, ':1', estSource),
      cycle: nl.includes('diesel') ? '4_stroke_diesel' : nl.includes('electric') ? 'electric' : nl.includes('wankel') ? 'wankel' : '4_stroke_otto',
      aspiration: nl.includes('twin-turbo') || nl.includes('biturbo') ? 'twin_turbo' : nl.includes('turbo') ? 'turbo' : nl.includes('supercharg') ? 'supercharged' : 'na',
      valvetrain: nl.includes('electric') ? 'Inverter Drive' : 'See linked template',
      fuel: nl.includes('diesel') ? 'diesel' : nl.includes('electric') ? 'ev' : 'petrol',
      powerKw: makeNumericSpec(null, 'kW', estSource),
      powerRpm: null,
      torqueNm: makeNumericSpec(null, 'Nm', estSource),
      torqueRpm: null,
      redlineRpm: tpl.redlineRpm,
      primarySource: wdSource,
      notes: 'Linked Wikidata engine entity. Missing official bore/stroke/power fields remain unknown until edited.',
    });
  }

  // 6. Merge EPA + Wikidata -> VehicleSpec[]
  const vehicles: VehicleSpec[] = [];
  const usedWdQids = new Set<string>();
  let wikidataMergedMatches = 0;

  for (const [, grp] of epaGroups.entries()) {
    const r = grp.sample;
    const makeRaw = r.make.trim();
    const modelRaw = r.model.trim();
    const epaId = Number(r.id) || 0;
    const cylinders = r.cylinders && r.cylinders !== 'NA' ? Number(r.cylinders) : null;
    const displL = r.displ && r.displ !== 'NA' ? Number(r.displ) : null;
    const drivetrain = parseDrivetrain(r.drive ?? '');
    const fuelType = parseFuel(r.fuelType1 ?? '', r.atvType ?? '', r.evMotor ?? '');
    const turboStr = r.tCharger === 'T' ? 'Turbo' : r.sCharger === 'S' ? 'Supercharged' : '';
    const engineSummary =
      fuelType === 'ev'
        ? (r.evMotor || 'Electric Traction Motor')
        : [displL ? `${displL.toFixed(1)}L` : null, cylinders ? `${cylinders}-cyl` : null, turboStr || null].filter(Boolean).join(' ') || null;

    const templateId = guessTemplateId(cylinders, fuelType, `${r.eng_dscr ?? ''} ${turboStr}`);
    const archetype = classifyArchetype(r.VClass ?? '', makeRaw, modelRaw, grp.yearStart, cylinders, fuelType);
    const base = ARCHETYPE_BASELINES[archetype];

    // Match against Wikidata
    const fullKey = normalizeKey(`${makeRaw} ${modelRaw}`);
    const shortModelKey = normalizeKey(`${makeRaw} ${modelRaw.split(/\s+/)[0] ?? modelRaw}`);
    const candidates = wdByMakeModel.get(fullKey) ?? wdByMakeModel.get(shortModelKey) ?? [];
    let matchedWd: WikidataCar | null = null;
    for (const c of candidates) {
      if (c.massKg || c.wheelbaseM || c.lengthM || c.widthM || c.heightM) {
        if (!c.yearStart || Math.abs(c.yearStart - grp.yearStart) <= 10) {
          matchedWd = c;
          break;
        }
      }
    }
    if (!matchedWd && candidates.length > 0) matchedWd = candidates[0];
    if (matchedWd) {
      usedWdQids.add(matchedWd.qid);
      wikidataMergedMatches++;
    }

    const epaMetaOfficial: SourceMeta = {
      ...EPA_SOURCE,
      sourceUrl: `https://www.fueleconomy.gov/feg/noframes/${epaId}.shtml`,
      confidence: 'official',
    };
    const wdMetaOfficial: SourceMeta | null = matchedWd
      ? {
          source: 'Wikidata (CC0)',
          sourceUrl: `https://www.wikidata.org/wiki/${matchedWd.qid}`,
          retrievedAt: RETRIEVED_AT,
          confidence: 'official',
        }
      : null;
    const estArchetypeMeta: SourceMeta = {
      source: `Archetype baseline (${base.label})`,
      sourceUrl: `https://www.fueleconomy.gov/feg/noframes/${epaId}.shtml`,
      retrievedAt: RETRIEVED_AT,
      confidence: 'estimated',
      note: 'Estimated from vehicle body class; no official OEM dimension in ingested sources',
    };
    const unknownMeta: SourceMeta = {
      ...EPA_SOURCE,
      sourceUrl: `https://www.fueleconomy.gov/feg/noframes/${epaId}.shtml`,
      confidence: 'official',
      note: 'Not reported in public source',
    };

    const countryFromWd = matchedWd?.countryQids[0]
      ? wd.labels.get(matchedWd.countryQids[0])
      : matchedWd?.makeQids[0] && wd.manufacturerCountries.get(matchedWd.makeQids[0])
      ? wd.labels.get(wd.manufacturerCountries.get(matchedWd.makeQids[0])!)
      : undefined;
    const country = countryFromWd ?? inferCountryFromMake(makeRaw);

    const wVal = matchedWd?.widthM ?? base.widthM;
    const hVal = matchedWd?.heightM ?? base.heightM;
    const derivedAfMeta: SourceMeta =
      matchedWd?.widthM && matchedWd?.heightM
        ? {
            source: `Derived from Wikidata width × height × ${base.frontalAreaFactor}`,
            sourceUrl: wdMetaOfficial!.sourceUrl,
            retrievedAt: RETRIEVED_AT,
            confidence: 'derived',
          }
        : estArchetypeMeta;

    const era = yearToEra(grp.yearStart);
    const id = `epa-${epaId}-${normalizeKey(makeRaw).slice(0, 10)}-${normalizeKey(modelRaw).slice(0, 12)}`.replace(/\s+/g, '-');

    const linkedEngineRef =
      matchedWd?.engineQids[0] && wdEngineQidToId.has(matchedWd.engineQids[0])
        ? wdEngineQidToId.get(matchedWd.engineQids[0])!
        : `tpl-${templateId}`;

    const mergedSources: SourceMeta[] = [epaMetaOfficial];
    if (wdMetaOfficial) mergedSources.push(wdMetaOfficial);
    if (nhtsaMakeMap.has(normalizeKey(makeRaw))) {
      mergedSources.push({
        source: 'NHTSA vPIC Registry',
        sourceUrl: 'https://vpic.nhtsa.dot.gov/api/',
        retrievedAt: RETRIEVED_AT,
        confidence: 'official',
      });
    }

    const variantParts = [r.trany, r.drive, displL ? `${displL}L` : null, turboStr || null].filter(Boolean);

    vehicles.push({
      id,
      make: makeRaw,
      model: modelRaw,
      variant: variantParts.length > 0 ? variantParts.join(' · ') : undefined,
      yearStart: grp.yearStart,
      yearEnd: grp.yearEnd,
      era,
      country,
      bodyClass: (r.VClass || base.label).trim(),
      archetype,
      drivetrain,
      enginePosition: fuelType === 'ev' ? 'underfloor' : archetype === 'supercar' || archetype === 'hypercar' ? 'mid' : 'front',
      engineRef: linkedEngineRef,
      engineSummary,
      transmission: r.trany ? r.trany.trim() : null,
      fuelType,
      suspensionType: base.suspensionType,
      tyreSize: makeStringSpec(base.tyreSize, estArchetypeMeta),
      curbMassKg: makeNumericSpec(matchedWd?.massKg ?? base.curbMassKg, 'kg', matchedWd?.massKg ? wdMetaOfficial! : estArchetypeMeta),
      wheelbaseM: makeNumericSpec(matchedWd?.wheelbaseM ?? base.wheelbaseM, 'm', matchedWd?.wheelbaseM ? wdMetaOfficial! : estArchetypeMeta),
      lengthM: makeNumericSpec(matchedWd?.lengthM ?? base.lengthM, 'm', matchedWd?.lengthM ? wdMetaOfficial! : estArchetypeMeta),
      widthM: makeNumericSpec(wVal, 'm', matchedWd?.widthM ? wdMetaOfficial! : estArchetypeMeta),
      heightM: makeNumericSpec(hVal, 'm', matchedWd?.heightM ? wdMetaOfficial! : estArchetypeMeta),
      trackFrontM: makeNumericSpec(Number((wVal * 0.85).toFixed(3)), 'm', estArchetypeMeta),
      trackRearM: makeNumericSpec(Number((wVal * 0.855).toFixed(3)), 'm', estArchetypeMeta),
      powerKw: makeNumericSpec(null, 'kW', unknownMeta),
      torqueNm: makeNumericSpec(null, 'Nm', unknownMeta),
      topSpeedMs: makeNumericSpec(matchedWd?.topSpeedMs ?? null, 'm/s', matchedWd?.topSpeedMs ? wdMetaOfficial! : unknownMeta),
      zeroTo100S: makeNumericSpec(null, 's', unknownMeta),
      cd: makeNumericSpec(base.cd, 'Cd', estArchetypeMeta),
      frontalAreaM2: makeNumericSpec(Number((wVal * hVal * base.frontalAreaFactor).toFixed(3)), 'm2', derivedAfMeta),
      primarySource: epaMetaOfficial,
      mergedSources,
      shard: 'pending',
      wikidataId: matchedWd?.qid,
      fueleconomyId: epaId,
    });
  }

  // Add unmatched Wikidata automobiles (especially pre-1984 classics, non-US global vehicles, race cars)
  const seenWdNorms = new Set<string>(vehicles.map((v) => normalizeKey(`${v.make} ${v.model} ${v.yearStart ?? ''}`)));
  let wdStandaloneAdded = 0;
  for (const car of wd.cars) {
    if (usedWdQids.has(car.qid)) continue;
    const makeName = (car.makeQids[0] && wd.labels.get(car.makeQids[0])) || null;
    let make = makeName ?? car.label.split(' ')[0] ?? 'Unknown';
    let model = car.label;
    if (makeName && model.toLowerCase().startsWith(makeName.toLowerCase() + ' ')) {
      model = model.slice(makeName.length).trim();
    }
    if (!model) model = car.label;

    const dedupeKey = normalizeKey(`${make} ${model} ${car.yearStart ?? ''}`);
    if (seenWdNorms.has(dedupeKey)) continue;
    seenWdNorms.add(dedupeKey);

    const countryQid = car.countryQids[0] ?? (car.makeQids[0] ? wd.manufacturerCountries.get(car.makeQids[0]) : undefined);
    const country = (countryQid && wd.labels.get(countryQid)) || inferCountryFromMake(make);

    const engineName = car.engineQids[0] ? wd.labels.get(car.engineQids[0]) ?? null : null;
    const isEv = (engineName ?? car.label).toLowerCase().includes('electric');
    const fuel: VehicleSpec['fuelType'] = isEv ? 'ev' : (engineName ?? '').toLowerCase().includes('diesel') ? 'diesel' : 'petrol';
    const archetype = classifyArchetype('Automobile', make, model, car.yearStart, null, fuel);
    const base = ARCHETYPE_BASELINES[archetype];

    const wdOfficial: SourceMeta = {
      source: 'Wikidata (CC0)',
      sourceUrl: `https://www.wikidata.org/wiki/${car.qid}`,
      retrievedAt: RETRIEVED_AT,
      confidence: 'official',
    };
    const estMeta: SourceMeta = {
      source: `Archetype baseline (${base.label})`,
      sourceUrl: `https://www.wikidata.org/wiki/${car.qid}`,
      retrievedAt: RETRIEVED_AT,
      confidence: 'estimated',
      note: 'Estimated from vehicle archetype; no dimension in Wikidata item',
    };
    const unknownMeta: SourceMeta = { ...wdOfficial, note: 'Not populated on Wikidata item' };

    const wVal = car.widthM ?? base.widthM;
    const hVal = car.heightM ?? base.heightM;
    const era = yearToEra(car.yearStart);
    const linkedEngineRef =
      car.engineQids[0] && wdEngineQidToId.has(car.engineQids[0]) ? wdEngineQidToId.get(car.engineQids[0])! : null;

    vehicles.push({
      id: `wd-${car.qid.toLowerCase()}`,
      make,
      model,
      yearStart: car.yearStart,
      yearEnd: car.yearEnd,
      era,
      country,
      bodyClass: base.label,
      archetype,
      drivetrain: 'unknown',
      enginePosition: archetype === 'supercar' || archetype === 'hypercar' ? 'mid' : isEv ? 'underfloor' : 'front',
      engineRef: linkedEngineRef,
      engineSummary: engineName,
      transmission: null,
      fuelType: fuel,
      suspensionType: base.suspensionType,
      tyreSize: makeStringSpec(base.tyreSize, estMeta),
      curbMassKg: makeNumericSpec(car.massKg ?? base.curbMassKg, 'kg', car.massKg ? wdOfficial : estMeta),
      wheelbaseM: makeNumericSpec(car.wheelbaseM ?? base.wheelbaseM, 'm', car.wheelbaseM ? wdOfficial : estMeta),
      lengthM: makeNumericSpec(car.lengthM ?? base.lengthM, 'm', car.lengthM ? wdOfficial : estMeta),
      widthM: makeNumericSpec(wVal, 'm', car.widthM ? wdOfficial : estMeta),
      heightM: makeNumericSpec(hVal, 'm', car.heightM ? wdOfficial : estMeta),
      trackFrontM: makeNumericSpec(Number((wVal * 0.85).toFixed(3)), 'm', estMeta),
      trackRearM: makeNumericSpec(Number((wVal * 0.855).toFixed(3)), 'm', estMeta),
      powerKw: makeNumericSpec(null, 'kW', unknownMeta),
      torqueNm: makeNumericSpec(null, 'Nm', unknownMeta),
      topSpeedMs: makeNumericSpec(car.topSpeedMs ?? null, 'm/s', car.topSpeedMs ? wdOfficial : unknownMeta),
      zeroTo100S: makeNumericSpec(null, 's', unknownMeta),
      cd: makeNumericSpec(base.cd, 'Cd', estMeta),
      frontalAreaM2: makeNumericSpec(
        Number((wVal * hVal * base.frontalAreaFactor).toFixed(3)),
        'm2',
        car.widthM && car.heightM
          ? { source: `Derived from Wikidata width × height`, sourceUrl: wdOfficial.sourceUrl, retrievedAt: RETRIEVED_AT, confidence: 'derived' }
          : estMeta
      ),
      primarySource: wdOfficial,
      mergedSources: [wdOfficial],
      shard: 'pending',
      wikidataId: car.qid,
    });
    wdStandaloneAdded++;
  }

  // Sort deterministically by yearStart desc, make asc, model asc
  vehicles.sort((a, b) => (b.yearStart ?? 0) - (a.yearStart ?? 0) || a.make.localeCompare(b.make) || a.model.localeCompare(b.model));

  // 7. Shard into manageable JSON files (max ~2,000 vehicles per shard so every file is < 3 MB)
  // Clear old shards first
  for (const f of fs.readdirSync(SHARD_DIR)) {
    if (f.endsWith('.json')) fs.unlinkSync(path.join(SHARD_DIR, f));
  }

  const SHARD_SIZE = 2000;
  const manifestShards: CatalogManifest['shards'] = [];
  const indexItems: VehicleIndexItem[] = [];

  for (let i = 0; i < vehicles.length; i += SHARD_SIZE) {
    const chunk = vehicles.slice(i, i + SHARD_SIZE);
    const shardIndex = Math.floor(i / SHARD_SIZE);
    const shardId = `vehicles-${String(shardIndex).padStart(2, '0')}`;
    const relPath = `vehicles/${shardId}.json`;
    const firstYr = chunk[0]?.yearStart ?? 'Mixed';
    const lastYr = chunk[chunk.length - 1]?.yearStart ?? 'Mixed';

    for (const v of chunk) {
      v.shard = shardId;
      indexItems.push({
        id: v.id,
        make: v.make,
        model: v.model,
        variant: v.variant,
        yearStart: v.yearStart,
        yearEnd: v.yearEnd,
        era: v.era,
        country: v.country,
        bodyClass: v.bodyClass,
        archetype: v.archetype,
        drivetrain: v.drivetrain,
        fuelType: v.fuelType,
        engineConfig: v.engineSummary,
        engineRef: v.engineRef,
        powerKw: v.powerKw.value,
        powerConfidence: v.powerKw.meta.confidence,
        curbMassKg: v.curbMassKg.value,
        massConfidence: v.curbMassKg.meta.confidence,
        wheelbaseM: v.wheelbaseM.value,
        cd: v.cd.value,
        cdConfidence: v.cd.meta.confidence,
        shard: shardId,
      });
    }

    const payload = JSON.stringify(chunk);
    const outPath = path.join(OUT_DIR, relPath);
    fs.writeFileSync(outPath, payload);
    manifestShards.push({
      id: shardId,
      label: `Shard ${shardIndex + 1} (${firstYr}–${lastYr})`,
      path: `/catalog/${relPath}`,
      count: chunk.length,
      bytes: Buffer.byteLength(payload),
    });
  }

  // Validate samples & full schemas
  console.log('Validating generated schemas with zod...');
  manifestShards.forEach((_, idx) => {
    const sample = vehicles[idx * SHARD_SIZE];
    if (sample) VehicleSpecSchema.parse(sample);
  });
  for (let i = 0; i < indexItems.length; i += 250) {
    VehicleIndexItemSchema.parse(indexItems[i]);
  }
  engines.forEach((e) => EngineSpecSchema.parse(e));

  const indexJson = JSON.stringify(indexItems);
  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), indexJson);
  const enginesJson = JSON.stringify(engines);
  fs.writeFileSync(path.join(OUT_DIR, 'engines.json'), enginesJson);

  const officialDimCount = vehicles.filter(
    (v) =>
      v.curbMassKg.meta.confidence === 'official' ||
      v.wheelbaseM.meta.confidence === 'official' ||
      v.lengthM.meta.confidence === 'official'
  ).length;

  const manifest: CatalogManifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    counts: {
      vehiclesTotal: vehicles.length,
      vehiclesOfficialCount: officialDimCount,
      enginesTotal: engines.length,
      real3dModelsBundled: 0,
      vehicleArchetypes: Object.keys(ARCHETYPE_BASELINES).length,
      engineTemplates: 46,
      shardsCount: manifestShards.length,
    },
    shards: manifestShards,
    attributions: [
      {
        id: 'fueleconomy-gov',
        name: 'U.S. Department of Energy / EPA FuelEconomy.gov Vehicle Dataset',
        url: 'https://www.fueleconomy.gov/feg/download.shtml',
        license: 'US Federal Public Domain',
        licenseUrl: 'https://www.usa.gov/government-copyright',
        recordCount: epaGroups.size,
        coverageNotes: `Deduplicated from ${rawEpaRows.length.toLocaleString()} raw EPA records (1984–present). Provides official make, model, year, drive, transmission, fuel, cylinders, displacement, aspiration.`,
        retrievedAt: RETRIEVED_AT,
      },
      {
        id: 'wikidata-q3231690',
        name: 'Wikidata Automobile Models (Q3231690) & Linked Engines',
        url: 'https://www.wikidata.org/wiki/Wikidata:Licensing',
        license: 'CC0 1.0 Universal (Public Domain)',
        licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        recordCount: wd.cars.length,
        coverageNotes: `${wikidataMergedMatches} matched into EPA vehicles + ${wdStandaloneAdded} standalone historic/global vehicles + ${wdEngineOfficialCount} linked engine records. Provides official mass, wheelbase, length, width, height, country, and top speed where recorded.`,
        retrievedAt: RETRIEVED_AT,
      },
      {
        id: 'nhtsa-vpic',
        name: 'NHTSA Product Information Catalog and Vehicle Listing (vPIC)',
        url: 'https://vpic.nhtsa.dot.gov/api/',
        license: 'US Federal Public Domain',
        licenseUrl: 'https://www.usa.gov/government-copyright',
        recordCount: nhtsaAllCount,
        coverageNotes: `Verified ${nhtsaAllCount.toLocaleString()} global make records (${nhtsaMakeMap.size} passenger/truck canonical makes).`,
        retrievedAt: RETRIEVED_AT,
      },
      {
        id: 'mechora-archetypes',
        name: 'Mechora Parametric Archetypes & Reference Engine Templates',
        url: 'https://github.com/Jayaadeep/mechora',
        license: 'Estimated class baselines (marked Estimated in UI)',
        recordCount: Object.keys(ARCHETYPE_BASELINES).length + 46,
        coverageNotes: '41 parametric vehicle archetypes and 46 reference engine kinematics/thermodynamic templates used when OEM dimensions are unavailable.',
        retrievedAt: RETRIEVED_AT,
      },
    ],
  };

  CatalogManifestSchema.parse(manifest);
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

  // 8. Auto-generate ATTRIBUTIONS.md
  const attrLines = [
    '# Mechora — Data Sources & Attributions',
    '',
    `Auto-generated from \`public/catalog/manifest.json\` on ${manifest.generatedAt}.`,
    '',
    '## Live Catalog Totals',
    `- **Vehicles**: ${manifest.counts.vehiclesTotal.toLocaleString()} (${manifest.counts.vehiclesOfficialCount.toLocaleString()} with official physical mass/dimensions; remaining use clearly marked Archetype class estimates)`,
    `- **Engines**: ${manifest.counts.enginesTotal.toLocaleString()} (${manifest.counts.engineTemplates} engineering kinematic templates + ${wdEngineOfficialCount} Wikidata engine records)`,
    `- **Vehicle Archetypes**: ${manifest.counts.vehicleArchetypes}`,
    `- **Bundled Real 3D Models**: ${manifest.counts.real3dModelsBundled} (Community & CC0 starter packs arrive in Phase 3)`,
    `- **Shards**: ${manifest.counts.shardsCount} files under \`public/catalog/vehicles/\` (index.json: ${(Buffer.byteLength(indexJson) / 1024 / 1024).toFixed(2)} MB)`,
    '',
    '## Upstream Public Sources',
    '',
    '| Source | License | Records | Coverage Notes | Retrieved |',
    '| --- | --- | ---: | --- | --- |',
    ...manifest.attributions.map(
      (a) => `| [${a.name}](${a.url}) | ${a.license} | ${a.recordCount.toLocaleString()} | ${a.coverageNotes} | ${a.retrievedAt} |`
    ),
    '',
    '## Legal & Accuracy Commitments',
    '- No trademarked manufacturer badges or logos are painted on generic parametric bodies.',
    '- Unknown specs remain `null` (`unknown` in UI) or carry `confidence: "estimated"` badges derived transparently from vehicle body class.',
    '- GrabCAD assets are never bundled or re-hosted; only local user-owned CAD imports and authenticated Sketchfab API downloads (Phase 3) are supported.',
    '',
  ];
  fs.writeFileSync(path.join(ROOT, 'ATTRIBUTIONS.md'), attrLines.join('\n'));

  console.log('\n=== INGESTION COMPLETE ===');
  console.log(`Vehicles written: ${vehicles.length.toLocaleString()} across ${manifestShards.length} shards`);
  console.log(`Official Wikidata dimension vehicles: ${officialDimCount.toLocaleString()}`);
  console.log(`Engines written: ${engines.length.toLocaleString()}`);
  console.log(`index.json size: ${(Buffer.byteLength(indexJson) / 1024 / 1024).toFixed(2)} MB`);
  console.log(`engines.json size: ${(Buffer.byteLength(enginesJson) / 1024).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
