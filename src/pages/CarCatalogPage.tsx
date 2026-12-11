import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { List, type RowComponentProps } from 'react-window';
import {
  ArrowLeft,
  ArrowUpRight,
  GitCompare,
  Heart,
  LayoutGrid,
  List as ListIcon,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { BRAND } from '../brand';
import { ARCHETYPE_BASELINES } from '../catalog/archetypes';
import {
  getVehicleById,
  getVehicleIndex,
} from '../catalog/catalogClient';
import type {
  CatalogFacets,
  CatalogWorkerInbound,
  CatalogWorkerOutbound,
} from '../catalog/catalogWorker';
import type { VehicleIndexItem, VehicleSpec } from '../catalog/schemas';
import {
  type UnitSystem,
  formatLength,
  formatMass,
  formatPower,
  formatSpeed,
} from '../catalog/units';
import { Button, Card, Modal, Skeleton, toast } from '../components/ui';
import { createProjectFromCatalogVehicle } from '../services/projectStore';
import { useAuthStore } from '../store/useAuthStore';

const FAV_STORAGE_KEY = BRAND.storageKeys.catalogFavs;

function ArchetypeSvgPreview({ item }: { item: VehicleIndexItem }) {
  const isTrack =
    item.archetype === 'hypercar' ||
    item.archetype === 'supercar' ||
    item.archetype === 'open_wheel' ||
    item.archetype === 'lmp_prototype';
  const isTall =
    item.archetype === 'suv' ||
    item.archetype === 'pickup' ||
    item.archetype === 'van' ||
    item.archetype === 'bus' ||
    item.archetype === 'box_truck';
  const roofY = isTrack ? 28 : isTall ? 18 : 22;
  const hoodY = isTrack ? 48 : isTall ? 38 : 42;

  return (
    <svg viewBox="0 0 180 70" className="h-12 w-32 shrink-0">
      <line x1="8" y1="58" x2="172" y2="58" stroke="rgba(246,244,242,0.12)" strokeWidth="1" />
      <path
        d={`M 18 52 L 32 ${isTall ? 20 : 34} L 68 ${roofY} L 116 ${roofY + 2} L 148 ${hoodY} L 166 50 L 166 54 L 18 54 Z`}
        fill="rgba(255,199,168,0.12)"
        stroke="#ffc7a8"
        strokeWidth="1.4"
      />
      <circle cx="48" cy="54" r="8" fill="#151514" stroke="#b0aba5" strokeWidth="1.5" />
      <circle cx="134" cy="54" r="8" fill="#151514" stroke="#b0aba5" strokeWidth="1.5" />
    </svg>
  );
}

interface CatalogRowData {
  items: VehicleIndexItem[];
  indices: number[];
  cols: number;
  viewMode: 'gallery' | 'table';
  units: UnitSystem;
  favorites: Set<string>;
  compareIds: string[];
  openingId: string | null;
  onToggleFav: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onOpenStudio: (item: VehicleIndexItem) => void;
}

function CatalogRow({ index, style, ...data }: RowComponentProps<CatalogRowData>) {
  if (data.viewMode === 'table') {
    const itemIdx = data.indices[index];
    const item = data.items[itemIdx];
    if (!item) return null;
    const isFav = data.favorites.has(item.id);
    const inCompare = data.compareIds.includes(item.id);

    return (
      <div style={style} className="px-1 py-1">
        <div className="flex h-full items-center justify-between gap-3 rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)] px-3.5 text-xs hover:border-[var(--mf-border-strong)]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate font-display font-semibold text-[var(--mf-text)]">
                {item.yearStart ? `${item.yearStart} ` : ''}
                {item.make} {item.model}
              </span>
              <span className="shrink-0 rounded bg-white/8 px-1.5 py-0.5 font-mono text-[10px] text-[var(--mf-text-muted)]">
                {ARCHETYPE_BASELINES[item.archetype]?.label ?? item.archetype}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-[var(--mf-text-muted)]">
              <span>{item.country}</span>
              <span>·</span>
              <span>{item.drivetrain}</span>
              <span>·</span>
              <span>{item.fuelType.toUpperCase()}</span>
              {item.engineConfig && (
                <>
                  <span>·</span>
                  <span className="truncate max-w-[220px]">{item.engineConfig}</span>
                </>
              )}
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-5 font-mono text-[11px] text-[var(--mf-text-muted)] tabular-nums">
            <div className="text-right">
              <div className="text-[var(--mf-text)]">{formatMass(item.curbMassKg, data.units)}</div>
              <div className="text-[9px] text-[var(--mf-text-subtle)]">
                {item.massConfidence === 'official' ? 'Official' : 'Est.'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[var(--mf-text)]">{formatLength(item.wheelbaseM, data.units)}</div>
              <div className="text-[9px] text-[var(--mf-text-subtle)]">Wheelbase</div>
            </div>
            <div className="text-right">
              <div className="text-[var(--mf-text)]">{item.cd ? item.cd.toFixed(2) : 'unknown'}</div>
              <div className="text-[9px] text-[var(--mf-text-subtle)]">Cd Est.</div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => data.onToggleFav(item.id)}
              aria-label="Favorite"
              className={`rounded p-1.5 cursor-pointer ${
                isFav ? 'text-[#ff4b4b]' : 'text-[var(--mf-text-subtle)] hover:text-[var(--mf-text)]'
              }`}
            >
              <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => data.onToggleCompare(item.id)}
              title="Add to compare (max 4)"
              className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                inCompare
                  ? 'bg-[#33b3f1]/20 text-[#33b3f1]'
                  : 'bg-white/6 text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
              }`}
            >
              {inCompare ? 'Comparing' : 'Compare'}
            </button>
            <Link
              to={`/catalog/models?q=${encodeURIComponent(
                `${item.yearStart ?? ''} ${item.make} ${item.model}`.trim()
              )}`}
              title="Find matching artist 3D car on Sketchfab"
              className="rounded border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 py-1 text-[11px] text-[var(--mf-text-muted)] hover:border-[#ffc7a8]/60 hover:text-[#ffc7a8]"
            >
              Real 3D
            </Link>
            <Button
              variant="ember"
              size="sm"
              disabled={data.openingId === item.id}
              rightIcon={<ArrowUpRight className="h-3 w-3" />}
              onClick={() => data.onOpenStudio(item)}
            >
              {data.openingId === item.id ? 'Loading…' : 'Open'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Gallery virtualized row containing `data.cols` cards
  const start = index * data.cols;
  const rowSlices = data.indices.slice(start, start + data.cols);

  return (
    <div style={style} className="grid grid-cols-1 gap-3 py-1.5 sm:grid-cols-2 lg:grid-cols-3">
      {rowSlices.map((idx) => {
        const item = data.items[idx];
        if (!item) return null;
        const isFav = data.favorites.has(item.id);
        const inCompare = data.compareIds.includes(item.id);

        return (
          <Card key={item.id} padding="md" className="flex flex-col justify-between gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-semibold text-[var(--mf-text)]">
                  {item.yearStart ? `${item.yearStart} ` : ''}
                  {item.make} {item.model}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-[var(--mf-text-muted)]">
                  {item.variant ?? item.bodyClass}
                </div>
              </div>
              <button
                type="button"
                onClick={() => data.onToggleFav(item.id)}
                aria-label="Favorite vehicle"
                className={`rounded p-1 cursor-pointer ${
                  isFav ? 'text-[#ff4b4b]' : 'text-[var(--mf-text-subtle)] hover:text-[var(--mf-text)]'
                }`}
              >
                <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-[var(--mf-radius-sm)] bg-[var(--mf-bg-1)] px-3 py-2">
              <ArchetypeSvgPreview item={item} />
              <div className="space-y-0.5 text-right font-mono text-[10px] text-[var(--mf-text-muted)] tabular-nums">
                <div>
                  {formatMass(item.curbMassKg, data.units)}{' '}
                  <span className="text-[9px] opacity-75">
                    {item.massConfidence === 'official' ? 'Off.' : 'Est.'}
                  </span>
                </div>
                <div>WB {formatLength(item.wheelbaseM, data.units)}</div>
                <div>{item.drivetrain} · {item.fuelType.toUpperCase()}</div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--mf-text-subtle)]">
              <span className="truncate">
                Generic · {ARCHETYPE_BASELINES[item.archetype]?.label}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => data.onToggleCompare(item.id)}
                  className={`rounded px-2 py-1 font-medium cursor-pointer ${
                    inCompare
                      ? 'bg-[#33b3f1]/20 text-[#33b3f1]'
                      : 'bg-white/6 text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
                  }`}
                >
                  {inCompare ? '✓ Compare' : '+ Compare'}
                </button>
                <Link
                  to={`/catalog/models?q=${encodeURIComponent(
                    `${item.yearStart ?? ''} ${item.make} ${item.model}`.trim()
                  )}`}
                  title="Find matching artist 3D car on Sketchfab"
                  className="rounded border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 py-1 font-medium text-[var(--mf-text-muted)] hover:border-[#ffc7a8]/60 hover:text-[#ffc7a8]"
                >
                  Real 3D
                </Link>
                <Button
                  variant="ember"
                  size="sm"
                  disabled={data.openingId === item.id}
                  onClick={() => data.onOpenStudio(item)}
                >
                  {data.openingId === item.id ? 'Opening…' : 'Open 3D'}
                </Button>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export function CarCatalogPage() {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.session?.user.id ?? 'guest');

  const [items, setItems] = useState<VehicleIndexItem[]>([]);
  const [matchedIndices, setMatchedIndices] = useState<number[]>([]);
  const [facets, setFacets] = useState<CatalogFacets>({
    eras: [],
    countries: [],
    archetypes: [],
    drivetrains: [],
    fuels: [],
  });
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [era, setEra] = useState('all');
  const [country, setCountry] = useState('all');
  const [archetype, setArchetype] = useState('all');
  const [drivetrain, setDrivetrain] = useState('all');
  const [fuelType, setFuelType] = useState('all');
  const [sortBy, setSortBy] = useState<'year_desc' | 'year_asc' | 'mass_asc' | 'make_asc'>('year_desc');
  const [viewMode, setViewMode] = useState<'gallery' | 'table'>('gallery');
  const [units, setUnits] = useState<UnitSystem>('metric');
  const [favOnly, setFavOnly] = useState(false);

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(FAV_STORAGE_KEY);
      return new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set();
    }
  });
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareSpecs, setCompareSpecs] = useState<VehicleSpec[]>([]);

  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const [cols, setCols] = useState(3);

  useEffect(() => {
    const updateCols = () => {
      const w = window.innerWidth;
      setCols(w >= 1024 ? 3 : w >= 640 ? 2 : 1);
    };
    updateCols();
    window.addEventListener('resize', updateCols);
    return () => window.removeEventListener('resize', updateCols);
  }, []);

  useEffect(() => {
    let active = true;
    const worker = new Worker(new URL('../catalog/catalogWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<CatalogWorkerOutbound>) => {
      if (!active) return;
      if (e.data.type === 'READY') {
        if (e.data.facets) setFacets(e.data.facets);
        setLoading(false);
        reqIdRef.current++;
        worker.postMessage({
          type: 'QUERY',
          requestId: reqIdRef.current,
          filters: { query, era, country, archetype, drivetrain, fuelType, sortBy },
        } satisfies CatalogWorkerInbound);
      } else if (e.data.type === 'RESULT' && e.data.requestId === reqIdRef.current) {
        setMatchedIndices(e.data.matchedIndices ?? []);
      }
    };

    getVehicleIndex()
      .then((idx) => {
        if (!active) return;
        setItems(idx);
        setMatchedIndices(Array.from({ length: idx.length }, (_, i) => i));
        worker.postMessage({ type: 'INIT', items: idx } satisfies CatalogWorkerInbound);
      })
      .catch((err) => {
        toast((err as Error).message, 'error');
        setLoading(false);
      });

    return () => {
      active = false;
      worker.terminate();
    };
  }, []);

  useEffect(() => {
    const worker = workerRef.current;
    if (!worker || items.length === 0) return;
    reqIdRef.current++;
    worker.postMessage({
      type: 'QUERY',
      requestId: reqIdRef.current,
      filters: { query, era, country, archetype, drivetrain, fuelType, sortBy },
    } satisfies CatalogWorkerInbound);
  }, [query, era, country, archetype, drivetrain, fuelType, sortBy, items.length]);

  const finalIndices = useMemo(() => {
    if (!favOnly) return matchedIndices;
    return matchedIndices.filter((i) => favorites.has(items[i]?.id));
  }, [matchedIndices, favOnly, favorites, items]);

  const toggleFav = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        toast('Compare up to 4 vehicles at once', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const openCompareModal = async () => {
    const picked = compareIds
      .map((id) => items.find((it) => it.id === id))
      .filter((x): x is VehicleIndexItem => Boolean(x));
    const full = await Promise.all(picked.map((p) => getVehicleById(p.id, p.shard)));
    setCompareSpecs(full.filter((x): x is VehicleSpec => Boolean(x)));
    setCompareOpen(true);
  };

  const handleOpenStudio = async (item: VehicleIndexItem) => {
    setOpeningId(item.id);
    try {
      const full = await getVehicleById(item.id, item.shard);
      if (!full) throw new Error('Vehicle record not found in shard');
      const created = await createProjectFromCatalogVehicle(userId, full);
      toast(`Loaded ${created.name} (Generic parametric 3D + all parts)`, 'success');
      navigate(`/studio/${created.id}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setOpeningId(null);
    }
  };

  const rowCount = viewMode === 'table' ? finalIndices.length : Math.ceil(finalIndices.length / cols);

  return (
    <div data-theme="forged" className="min-h-screen bg-[var(--mf-void)] text-[var(--mf-text)]">
      {/* Header */}
      <header className="mf-glass-subtle sticky top-0 z-20 border-x-0 border-t-0 px-5 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/dashboard">
              <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
                Garage
              </Button>
            </Link>
            <div>
              <h1 className="font-display text-base font-semibold tracking-tight">
                Vehicle Engineering Catalog
              </h1>
              <p className="font-mono text-[11px] text-[var(--mf-text-muted)]">
                {items.length.toLocaleString()} real vehicles (Tier A) · {Object.keys(ARCHETYPE_BASELINES).length} generic 3D archetypes (Tier B)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUnits((u) => (u === 'metric' ? 'imperial' : 'metric'))}
              className="rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--mf-text)] hover:border-[var(--mf-border-strong)] cursor-pointer"
            >
              Units: {units === 'metric' ? 'SI Metric' : 'Imperial'}
            </button>
            {compareIds.length > 0 && (
              <Button
                variant="plasma"
                size="sm"
                leftIcon={<GitCompare className="h-3.5 w-3.5" />}
                onClick={openCompareModal}
              >
                Compare ({compareIds.length}/4)
              </Button>
            )}
            <Link to="/credits">
              <Button variant="secondary" size="sm">
                Data Sources
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
        {/* Search & Facet Filter Strip */}
        <Card padding="sm" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--mf-text-subtle)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 27,374 cars by make, model, year, drivetrain, engine…"
                className="h-9 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] pr-3 pl-8 text-xs text-[var(--mf-text)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setFavOnly((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-[var(--mf-radius-md)] border px-3 text-xs font-medium cursor-pointer ${
                favOnly
                  ? 'border-[#ff4b4b] bg-[#ff4b4b]/15 text-[#ff4b4b]'
                  : 'border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] text-[var(--mf-text-muted)]'
              }`}
            >
              <Heart className="h-3.5 w-3.5" fill={favOnly ? 'currentColor' : 'none'} />
              Favorites ({favorites.size})
            </button>

            <div className="inline-flex rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                aria-label="Gallery view"
                className={`rounded-[var(--mf-radius-sm)] p-1.5 cursor-pointer ${
                  viewMode === 'gallery' ? 'bg-[var(--mf-bg-3)] text-[var(--mf-text)]' : 'text-[var(--mf-text-muted)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`rounded-[var(--mf-radius-sm)] p-1.5 cursor-pointer ${
                  viewMode === 'table' ? 'bg-[var(--mf-bg-3)] text-[var(--mf-text)]' : 'text-[var(--mf-text-muted)]'
                }`}
              >
                <ListIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--mf-text-subtle)]" />
            <select
              aria-label="Filter by era"
              value={era}
              onChange={(e) => setEra(e.target.value)}
              className="h-8 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 text-xs text-[var(--mf-text)]"
            >
              <option value="all">All Eras</option>
              {facets.eras.map((v) => (
                <option key={v} value={v}>{v.replace('_', ' ')}</option>
              ))}
            </select>

            <select
              aria-label="Filter by country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="h-8 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 text-xs text-[var(--mf-text)]"
            >
              <option value="all">All Countries</option>
              {facets.countries.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>

            <select
              aria-label="Filter by archetype"
              value={archetype}
              onChange={(e) => setArchetype(e.target.value)}
              className="h-8 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 text-xs text-[var(--mf-text)]"
            >
              <option value="all">All 41 Archetypes</option>
              {facets.archetypes.map((v) => (
                <option key={v} value={v}>
                  {ARCHETYPE_BASELINES[v as keyof typeof ARCHETYPE_BASELINES]?.label ?? v}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by drivetrain"
              value={drivetrain}
              onChange={(e) => setDrivetrain(e.target.value)}
              className="h-8 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 text-xs text-[var(--mf-text)]"
            >
              <option value="all">All Drivetrains</option>
              {facets.drivetrains.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>

            <select
              aria-label="Filter by fuel"
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value)}
              className="h-8 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 text-xs text-[var(--mf-text)]"
            >
              <option value="all">All Fuels</option>
              {facets.fuels.map((v) => (
                <option key={v} value={v}>{v.toUpperCase()}</option>
              ))}
            </select>

            <select
              aria-label="Sort catalog"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="ml-auto h-8 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 text-xs text-[var(--mf-text)]"
            >
              <option value="year_desc">Sort: Newest Year</option>
              <option value="year_asc">Sort: Oldest Year</option>
              <option value="mass_asc">Sort: Lightest Mass</option>
              <option value="make_asc">Sort: Make A–Z</option>
            </select>
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mf-text-muted)]">
          <span>
            Showing <strong className="font-mono text-[var(--mf-text)]">{finalIndices.length.toLocaleString()}</strong> vehicles
          </span>
          <span className="text-[11px]">
            Tier B 3D models are <strong>generic parametric representations</strong> driven by real specs — no OEM logos or trademarks.
          </span>
        </div>

        {/* Virtualized 60fps Catalog List */}
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Card key={n} padding="md" className="space-y-3">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-8 w-full" />
              </Card>
            ))}
          </div>
        ) : finalIndices.length === 0 ? (
          <Card padding="lg" className="text-center text-sm text-[var(--mf-text-muted)]">
            No vehicles match your active filters.
          </Card>
        ) : (
          <div className="h-[calc(100vh-275px)] min-h-[420px]">
            <List<CatalogRowData>
              rowCount={rowCount}
              rowHeight={viewMode === 'table' ? 68 : 206}
              defaultHeight={600}
              rowComponent={CatalogRow}
              rowProps={{
                items,
                indices: finalIndices,
                cols,
                viewMode,
                units,
                favorites,
                compareIds,
                openingId,
                onToggleFav: toggleFav,
                onToggleCompare: toggleCompare,
                onOpenStudio: handleOpenStudio,
              }}
            />
          </div>
        )}
      </main>

      {/* Compare Up To 4 Vehicles Modal */}
      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Side-by-Side Vehicle Spec Comparison"
        subtitle="Verified provenance per field (Official vs Derived vs Estimated)."
        maxWidth="max-w-4xl"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-[var(--mf-border)]">
                <th className="py-2 pr-4 font-sans text-[var(--mf-text-muted)]">Metric</th>
                {compareSpecs.map((sp) => (
                  <th key={sp.id} className="px-3 py-2 font-display text-[var(--mf-text)]">
                    {sp.yearStart ? `${sp.yearStart} ` : ''}
                    {sp.make} {sp.model}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--mf-border)]/50">
              <tr>
                <td className="py-2 pr-4 font-sans text-[var(--mf-text-muted)]">Class / Archetype</td>
                {compareSpecs.map((sp) => (
                  <td key={sp.id} className="px-3 py-2 font-sans">{sp.bodyClass}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-[var(--mf-text-muted)]">Mass</td>
                {compareSpecs.map((sp) => (
                  <td key={sp.id} className="px-3 py-2">
                    {formatMass(sp.curbMassKg.value, units)} ({sp.curbMassKg.meta.confidence})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-[var(--mf-text-muted)]">Wheelbase</td>
                {compareSpecs.map((sp) => (
                  <td key={sp.id} className="px-3 py-2">
                    {formatLength(sp.wheelbaseM.value, units)} ({sp.wheelbaseM.meta.confidence})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-[var(--mf-text-muted)]">Length × Width × Height</td>
                {compareSpecs.map((sp) => (
                  <td key={sp.id} className="px-3 py-2">
                    {formatLength(sp.lengthM.value, units)} × {formatLength(sp.widthM.value, units)} × {formatLength(sp.heightM.value, units)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-[var(--mf-text-muted)]">Power / Top Speed</td>
                {compareSpecs.map((sp) => (
                  <td key={sp.id} className="px-3 py-2">
                    {formatPower(sp.powerKw.value, units)} · {formatSpeed(sp.topSpeedMs.value, units)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-[var(--mf-text-muted)]">Cd (Est.) / Drivetrain</td>
                {compareSpecs.map((sp) => (
                  <td key={sp.id} className="px-3 py-2">
                    {sp.cd.value?.toFixed(2) ?? 'unknown'} · {sp.drivetrain}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}
