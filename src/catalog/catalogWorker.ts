import MiniSearch from 'minisearch';
import type { VehicleIndexItem } from './schemas';

export interface CatalogQueryFilters {
  query?: string;
  era?: string;
  country?: string;
  archetype?: string;
  drivetrain?: string;
  fuelType?: string;
  sortBy?: 'year_desc' | 'year_asc' | 'mass_asc' | 'make_asc';
}

export interface CatalogWorkerInbound {
  type: 'INIT' | 'QUERY';
  items?: VehicleIndexItem[];
  requestId?: number;
  filters?: CatalogQueryFilters;
}

export interface CatalogFacets {
  eras: string[];
  countries: string[];
  archetypes: string[];
  drivetrains: string[];
  fuels: string[];
}

export interface CatalogWorkerOutbound {
  type: 'READY' | 'RESULT';
  totalCount?: number;
  facets?: CatalogFacets;
  requestId?: number;
  matchedIndices?: number[];
}

let allItems: VehicleIndexItem[] = [];
let idToIdx = new Map<string, number>();
let searchEngine: MiniSearch<VehicleIndexItem & { yearLabel: string }> | null = null;
let cachedFacets: CatalogFacets = {
  eras: [],
  countries: [],
  archetypes: [],
  drivetrains: [],
  fuels: [],
};

function computeFacets(items: VehicleIndexItem[]): CatalogFacets {
  const eras = new Set<string>();
  const countries = new Set<string>();
  const archetypes = new Set<string>();
  const drivetrains = new Set<string>();
  const fuels = new Set<string>();
  for (const item of items) {
    eras.add(item.era);
    if (item.country && item.country !== 'Unknown') countries.add(item.country);
    archetypes.add(item.archetype);
    drivetrains.add(item.drivetrain);
    fuels.add(item.fuelType);
  }
  return {
    eras: Array.from(eras),
    countries: Array.from(countries).sort(),
    archetypes: Array.from(archetypes).sort(),
    drivetrains: Array.from(drivetrains),
    fuels: Array.from(fuels),
  };
}

self.onmessage = (e: MessageEvent<CatalogWorkerInbound>) => {
  const msg = e.data;
  if (msg.type === 'INIT' && msg.items) {
    allItems = msg.items;
    idToIdx = new Map();
    const docs = allItems.map((it, idx) => {
      idToIdx.set(it.id, idx);
      return {
        ...it,
        yearLabel: it.yearStart ? String(it.yearStart) : '',
      };
    });
    searchEngine = new MiniSearch({
      fields: ['make', 'model', 'variant', 'country', 'bodyClass', 'engineConfig', 'yearLabel'],
      storeFields: ['id'],
      searchOptions: {
        prefix: true,
        fuzzy: 0.15,
        boost: { make: 2, model: 2.5, yearLabel: 1.5 },
      },
    });
    searchEngine.addAll(docs);
    cachedFacets = computeFacets(allItems);
    const out: CatalogWorkerOutbound = {
      type: 'READY',
      totalCount: allItems.length,
      facets: cachedFacets,
    };
    self.postMessage(out);
    return;
  }

  if (msg.type === 'QUERY') {
    const f = msg.filters ?? {};
    const q = (f.query ?? '').trim();
    let candidateIndices: number[];

    if (q.length > 0 && searchEngine) {
      const hits = searchEngine.search(q, { combineWith: 'AND' });
      candidateIndices = [];
      for (const h of hits) {
        const idx = idToIdx.get(String(h.id));
        if (idx !== undefined) candidateIndices.push(idx);
      }
    } else {
      candidateIndices = Array.from({ length: allItems.length }, (_, i) => i);
    }

    const filtered: number[] = [];
    for (const idx of candidateIndices) {
      const item = allItems[idx];
      if (f.era && f.era !== 'all' && item.era !== f.era) continue;
      if (f.country && f.country !== 'all' && item.country !== f.country) continue;
      if (f.archetype && f.archetype !== 'all' && item.archetype !== f.archetype) continue;
      if (f.drivetrain && f.drivetrain !== 'all' && item.drivetrain !== f.drivetrain) continue;
      if (f.fuelType && f.fuelType !== 'all' && item.fuelType !== f.fuelType) continue;
      filtered.push(idx);
    }

    const sortBy = f.sortBy ?? 'year_desc';
    if (sortBy === 'year_asc') {
      filtered.sort((a, b) => (allItems[a].yearStart ?? 9999) - (allItems[b].yearStart ?? 9999));
    } else if (sortBy === 'mass_asc') {
      filtered.sort((a, b) => (allItems[a].curbMassKg ?? 99999) - (allItems[b].curbMassKg ?? 99999));
    } else if (sortBy === 'make_asc') {
      filtered.sort(
        (a, b) =>
          allItems[a].make.localeCompare(allItems[b].make) ||
          allItems[a].model.localeCompare(allItems[b].model)
      );
    } else if (!q) {
      // default index is already year_desc when no query
    } else {
      filtered.sort((a, b) => (allItems[b].yearStart ?? 0) - (allItems[a].yearStart ?? 0));
    }

    const out: CatalogWorkerOutbound = {
      type: 'RESULT',
      requestId: msg.requestId,
      matchedIndices: filtered,
    };
    self.postMessage(out);
  }
};
