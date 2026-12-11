/**
 * Phase 0 Data Source Verification Script
 * Makes small real requests to FuelEconomy.gov, NHTSA vPIC, Wikidata SPARQL,
 * and Sketchfab Data API v3, recording HTTP status, response shape, counts,
 * field coverage, and limits.
 *
 * Run: node scripts/verify-sources.ts
 */

import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const USER_AGENT =
  'MechForge3D-SourceVerifier/1.0 (Educational Mechanical Engineering Studio; client-first)';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 20000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...(init.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// 1. FuelEconomy.gov (REST + Bulk CSV ZIP)
// ---------------------------------------------------------------------------
async function verifyFuelEconomy() {
  console.log('\n[1/4] Verifying FuelEconomy.gov...');
  const result: Record<string, unknown> = {
    source: 'FuelEconomy.gov',
    restBase: 'https://www.fueleconomy.gov/ws/rest',
    bulkUrl: 'https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip',
  };

  try {
    const yearRes = await fetchWithTimeout(
      'https://www.fueleconomy.gov/ws/rest/vehicle/menu/year',
      { headers: { Accept: 'application/json' } }
    );
    const makeRes = await fetchWithTimeout(
      'https://www.fueleconomy.gov/ws/rest/vehicle/menu/make?year=2024',
      { headers: { Accept: 'application/json' } }
    );
    const modelRes = await fetchWithTimeout(
      'https://www.fueleconomy.gov/ws/rest/vehicle/menu/model?year=2024&make=Toyota',
      { headers: { Accept: 'application/json' } }
    );
    const optRes = await fetchWithTimeout(
      'https://www.fueleconomy.gov/ws/rest/vehicle/menu/options?year=2024&make=Toyota&model=Camry',
      { headers: { Accept: 'application/json' } }
    );

    const optJson = (await optRes.json()) as {
      menuItem?: { value: string; text: string } | Array<{ value: string; text: string }>;
    };
    const firstOption = Array.isArray(optJson.menuItem)
      ? optJson.menuItem[0]
      : optJson.menuItem;

    let sampleVehicle: Record<string, unknown> | null = null;
    if (firstOption?.value) {
      const vehRes = await fetchWithTimeout(
        `https://www.fueleconomy.gov/ws/rest/vehicle/${firstOption.value}`,
        { headers: { Accept: 'application/json' } }
      );
      sampleVehicle = (await vehRes.json()) as Record<string, unknown>;
    }

    const yearJson = (await yearRes.json()) as { menuItem?: Array<{ value: string }> };
    const makeJson = (await makeRes.json()) as { menuItem?: Array<{ value: string }> };
    const modelJson = (await modelRes.json()) as { menuItem?: Array<{ value: string }> };

    // Download bulk CSV zip (~1.8 MB) to verify exact row count and real field coverage
    const bulkRes = await fetchWithTimeout(
      'https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip',
      {},
      30000
    );
    const bulkBuf = Buffer.from(await bulkRes.arrayBuffer());
    const tmpZip = '/tmp/mf_vehicles.csv.zip';
    writeFileSync(tmpZip, bulkBuf);
    const csvText = execFileSync('unzip', ['-p', tmpZip], {
      maxBuffer: 64 * 1024 * 1024,
      encoding: 'utf8',
    });
    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const headers = parseCsvRow(lines[0]);
    const totalRows = lines.length - 1;

    const trackedFields = [
      'make',
      'model',
      'year',
      'VClass',
      'drive',
      'trany',
      'cylinders',
      'displ',
      'fuelType1',
      'atvType',
      'charge240',
      'evMotor',
      'eng_dscr',
      'comb08',
    ];
    const fieldIdx: Record<string, number> = {};
    for (const f of trackedFields) {
      fieldIdx[f] = headers.indexOf(f);
    }

    const counts: Record<string, number> = {};
    for (const f of trackedFields) counts[f] = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvRow(lines[i]);
      for (const f of trackedFields) {
        const idx = fieldIdx[f];
        if (idx >= 0) {
          const val = (cols[idx] ?? '').trim();
          if (val !== '' && val !== '0' && val.toUpperCase() !== 'NA') {
            counts[f] += 1;
          }
        }
      }
    }

    result.status = 'OK';
    result.restMenuYearsCount = yearJson.menuItem?.length ?? 0;
    result.restMakes2024Count = makeJson.menuItem?.length ?? 0;
    result.restToyotaModels2024Count = modelJson.menuItem?.length ?? 0;
    result.sampleVehicleKeys = sampleVehicle ? Object.keys(sampleVehicle) : [];
    result.sampleVehicleExcerpt = sampleVehicle
      ? {
          id: sampleVehicle.id,
          year: sampleVehicle.year,
          make: sampleVehicle.make,
          model: sampleVehicle.model,
          cylinders: sampleVehicle.cylinders,
          displ: sampleVehicle.displ,
          drive: sampleVehicle.drive,
          trany: sampleVehicle.trany,
          VClass: sampleVehicle.VClass,
          fuelType1: sampleVehicle.fuelType1,
        }
      : null;
    result.bulkZipStatus = bulkRes.status;
    result.bulkZipBytes = bulkBuf.length;
    result.bulkCsvColumns = headers.length;
    result.bulkCsvHeaderSample = headers.slice(0, 30);
    result.bulkTotalRecords = totalRows;
    result.bulkFieldCoverage = Object.fromEntries(
      trackedFields.map((f) => [
        f,
        {
          present: counts[f],
          pct: Number(((counts[f] / Math.max(1, totalRows)) * 100).toFixed(1)),
        },
      ])
    );
    result.missingEngineeringFields = [
      'curbMass',
      'wheelbase',
      'length',
      'width',
      'height',
      'powerKw/Hp',
      'torqueNm',
      'topSpeed',
      'zeroToHundred',
      'cd/af',
    ];
  } catch (err) {
    result.status = 'FAILED';
    result.error = (err as Error).message;
  }

  return result;
}

function parseCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

// ---------------------------------------------------------------------------
// 2. NHTSA vPIC API
// ---------------------------------------------------------------------------
async function verifyNhtsaVpic() {
  console.log('[2/4] Verifying NHTSA vPIC...');
  const result: Record<string, unknown> = {
    source: 'NHTSA vPIC',
    baseUrl: 'https://vpic.nhtsa.dot.gov/api/',
  };

  try {
    const [allMakesRes, carMakesRes, toyotaModelsRes] = await Promise.all([
      fetchWithTimeout('https://vpic.nhtsa.dot.gov/api/vehicles/GetAllMakes?format=json'),
      fetchWithTimeout(
        'https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car?format=json'
      ),
      fetchWithTimeout(
        'https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMake/toyota?format=json'
      ),
    ]);

    const allMakes = (await allMakesRes.json()) as {
      Count: number;
      Results: Array<Record<string, unknown>>;
    };
    const carMakes = (await carMakesRes.json()) as {
      Count: number;
      Results: Array<Record<string, unknown>>;
    };
    const toyotaModels = (await toyotaModelsRes.json()) as {
      Count: number;
      Results: Array<Record<string, unknown>>;
    };

    result.status = 'OK';
    result.httpStatus = allMakesRes.status;
    result.allMakesCount = allMakes.Count;
    result.passengerCarMakesCount = carMakes.Count;
    result.sampleMakeShape = allMakes.Results[0] ?? null;
    result.sampleCarMakeShape = carMakes.Results[0] ?? null;
    result.toyotaModelsCount = toyotaModels.Count;
    result.sampleModelShape = toyotaModels.Results[0] ?? null;
    result.note =
      'Returns make/model registry only (Make_ID, Make_Name, Model_ID, Model_Name) without curb mass, wheelbase, or engine specs (those require per-VIN decoding).';
  } catch (err) {
    result.status = 'FAILED';
    result.error = (err as Error).message;
  }

  return result;
}

// ---------------------------------------------------------------------------
// 3. Wikidata SPARQL (Discover properties dynamically from Q3231690)
// ---------------------------------------------------------------------------
async function runSparql(query: string) {
  const url = `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(
    url,
    {
      headers: {
        Accept: 'application/sparql-results+json',
        'User-Agent': USER_AGENT,
      },
    },
    45000
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
  }
  return (await res.json()) as {
    results: { bindings: Array<Record<string, { value: string; type: string }>> };
  };
}

async function verifyWikidata() {
  console.log('[3/4] Verifying Wikidata SPARQL + wbgetentities (discovering Q3231690 properties)...');
  const result: Record<string, unknown> = {
    source: 'Wikidata SPARQL + MediaWiki wbgetentities',
    endpoint: 'https://query.wikidata.org/sparql',
    targetClass: 'Q3231690 (car model)',
  };

  try {
    // Query 1: Lightweight fetch of 50 Q3231690 QIDs (avoids Blazegraph ?p ?val timeout)
    const sampleItemsQuery = `SELECT ?car WHERE { ?car wdt:P31 wd:Q3231690 . } LIMIT 50`;
    const sampleItems = await runSparql(sampleItemsQuery);
    const qids = sampleItems.results.bindings
      .map((b) => b.car.value.split('/').pop())
      .filter(Boolean) as string[];
    await sleep(1000);

    // Step 2: Discover property IDs & labels from real Q3231690 claims via wbgetentities
    const entRes = await fetchWithTimeout(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qids.slice(0, 50).join('|')}&props=claims|labels&languages=en&format=json`
    );
    const entJson = (await entRes.json()) as {
      entities?: Record<
        string,
        {
          labels?: { en?: { value: string } };
          claims?: Record<string, Array<{ mainsnak?: { datavalue?: { value?: unknown } } }>>;
        }
      >;
    };

    const pidCounts: Record<string, number> = {};
    for (const ent of Object.values(entJson.entities ?? {})) {
      for (const pid of Object.keys(ent.claims ?? {})) {
        pidCounts[pid] = (pidCounts[pid] ?? 0) + 1;
      }
    }
    const topPids = Object.entries(pidCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 48)
      .map(([pid]) => pid);

    await sleep(500);
    const lblRes = await fetchWithTimeout(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${topPids.join('|')}&props=labels&languages=en&format=json`
    );
    const lblJson = (await lblRes.json()) as {
      entities?: Record<string, { labels?: { en?: { value: string } } }>;
    };

    const discoveredProperties = topPids.map((pid) => ({
      id: pid,
      label: lblJson.entities?.[pid]?.labels?.en?.value ?? pid,
      sampleHitsOutOf50: pidCounts[pid],
    }));

    const findProp = (patterns: RegExp[]) =>
      discoveredProperties.find((p) => patterns.some((re) => re.test(p.label)))?.id;

    // Also probe labels of ANY additional property present across the 50 items if not in top 48
    const remainingPids = Object.keys(pidCounts).filter((pid) => !topPids.includes(pid));
    if (remainingPids.length > 0) {
      const extraChunks = [remainingPids.slice(0, 50), remainingPids.slice(50, 100)].filter(
        (c) => c.length > 0
      );
      for (const chunk of extraChunks) {
        await sleep(300);
        const r2 = await fetchWithTimeout(
          `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${chunk.join('|')}&props=labels&languages=en&format=json`
        );
        const j2 = (await r2.json()) as {
          entities?: Record<string, { labels?: { en?: { value: string } } }>;
        };
        for (const pid of chunk) {
          discoveredProperties.push({
            id: pid,
            label: j2.entities?.[pid]?.labels?.en?.value ?? pid,
            sampleHitsOutOf50: pidCounts[pid],
          });
        }
      }
    }

    const matchedProps = {
      manufacturer: findProp([/^manufacturer$/i]),
      countryOfOrigin: findProp([/^country of origin$/i, /^country$/i]),
      inception: findProp([/^inception$/i, /^start time$/i, /^publication date$/i]),
      dissolvedOrEnd: findProp([/^dissolved, abolished or demolished date$/i, /^end time$/i]),
      mass: findProp([/^mass$/i]),
      length: findProp([/^length$/i]),
      width: findProp([/^width$/i]),
      height: findProp([/^height$/i]),
      wheelbase: findProp([/^wheelbase$/i]),
      poweredBy: findProp([/^powered by$/i, /^engine$/i]),
      power: findProp([/^power$/i, /^maximum power$/i]),
    };

    // Query 3: Measure field coverage across a polite 200-item SPARQL batch using discovered IDs
    await sleep(1000);
    const optionalClauses = Object.entries(matchedProps)
      .filter(([, pid]) => Boolean(pid))
      .map(([key, pid]) => `OPTIONAL { ?car wdt:${pid} ?${key} . }`)
      .join('\n        ');

    const sampleVars = Object.entries(matchedProps)
      .filter(([, pid]) => Boolean(pid))
      .map(([key]) => `(SAMPLE(?${key}) AS ?s_${key})`)
      .join(' ');

    const coverageQuery = `
      SELECT ?car ?carLabel ${sampleVars} WHERE {
        {
          SELECT ?car WHERE { ?car wdt:P31 wd:Q3231690 . } LIMIT 200
        }
        ${optionalClauses}
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      }
      GROUP BY ?car ?carLabel
    `;
    const covData = await runSparql(coverageQuery);
    const rows = covData.results.bindings;

    const coverageCounts: Record<string, { present: number; pct: number }> = {};
    for (const key of Object.keys(matchedProps)) {
      const col = `s_${key}`;
      const hits = rows.filter((r) => Boolean(r[col]?.value)).length;
      coverageCounts[key] = {
        present: hits,
        pct: Number(((hits / Math.max(1, rows.length)) * 100).toFixed(1)),
      };
    }

    // Query 4: Polite fast count of Q3231690 direct instances
    let totalDirectCount: number | string = 'timeout';
    try {
      await sleep(1000);
      const countRes = await runSparql(
        `SELECT (COUNT(?car) AS ?total) WHERE { ?car wdt:P31 wd:Q3231690 . }`
      );
      totalDirectCount = Number(countRes.results.bindings[0]?.total?.value ?? 0);
    } catch {
      totalDirectCount = 'timed_out_use_decade_batches';
    }

    result.status = 'OK';
    result.totalDirectQ3231690Count = totalDirectCount;
    result.sampleBatchSize = rows.length;
    result.discoveredTopProperties = discoveredProperties
      .sort((a, b) => b.sampleHitsOutOf50 - a.sampleHitsOutOf50)
      .slice(0, 30);
    result.matchedEngineeringPropertyIds = matchedProps;
    result.sampleFieldCoverage = coverageCounts;
    result.sampleRecord = rows[0]
      ? Object.fromEntries(Object.entries(rows[0]).map(([k, v]) => [k, v.value]))
      : null;
  } catch (err) {
    result.status = 'FAILED';
    result.error = (err as Error).message;
  }

  return result;
}

// ---------------------------------------------------------------------------
// 4. Sketchfab Data API v3
// ---------------------------------------------------------------------------
async function verifySketchfab() {
  console.log('[4/4] Verifying Sketchfab Data API v3...');
  const result: Record<string, unknown> = {
    source: 'Sketchfab Data API v3',
    searchEndpoint:
      'https://api.sketchfab.com/v3/search?type=models&q=sports%20car&downloadable=true&licenses=cc0,by,by-sa&count=5',
  };

  try {
    const res = await fetchWithTimeout(
      'https://api.sketchfab.com/v3/search?type=models&q=sports%20car&downloadable=true&licenses=cc0,by,by-sa&count=5',
      { headers: { Accept: 'application/json' } }
    );
    const data = (await res.json()) as {
      cursors?: { next?: string | null };
      results?: Array<{
        uid: string;
        name: string;
        viewerUrl: string;
        isDownloadable: boolean;
        vertexCount?: number;
        faceCount?: number;
        license?: { slug?: string; label?: string };
        user?: { displayName?: string; username?: string; profileUrl?: string };
        thumbnails?: { images?: Array<{ url: string; width: number }> };
      }>;
    };

    const first = data.results?.[0];
    let downloadProbeStatus: number | null = null;
    if (first?.uid) {
      const dlRes = await fetchWithTimeout(
        `https://api.sketchfab.com/v3/models/${first.uid}/download`,
        { headers: { Accept: 'application/json' } }
      );
      downloadProbeStatus = dlRes.status;
    }

    result.status = res.ok ? 'OK' : `HTTP_${res.status}`;
    result.httpStatus = res.status;
    result.returnedCount = data.results?.length ?? 0;
    result.hasNextCursor = Boolean(data.cursors?.next);
    result.unauthenticatedDownloadApiStatus = downloadProbeStatus;
    result.sampleModel = first
      ? {
          uid: first.uid,
          name: first.name,
          viewerUrl: first.viewerUrl,
          isDownloadable: first.isDownloadable,
          license: first.license,
          author: first.user?.displayName ?? first.user?.username,
          vertexCount: first.vertexCount,
          faceCount: first.faceCount,
          thumbnailCount: first.thumbnails?.images?.length ?? 0,
        }
      : null;
  } catch (err) {
    result.status = 'FAILED';
    result.error = (err as Error).message;
  }

  return result;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const verifiedAt = new Date().toISOString();
  const fuelEconomy = await verifyFuelEconomy();
  const nhtsa = await verifyNhtsaVpic();
  const wikidata = await verifyWikidata();
  const sketchfab = await verifySketchfab();

  const report = {
    verifiedAt,
    sources: { fuelEconomy, nhtsa, wikidata, sketchfab },
  };

  console.log('\n=== PHASE 0 VERIFICATION SUMMARY ===');
  console.log(JSON.stringify(report, null, 2));

  const outJsonPath = join('/tmp', 'mechforge_phase0_sources.json');
  writeFileSync(outJsonPath, JSON.stringify(report, null, 2));
  console.log(`\nRaw JSON saved to ${outJsonPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
