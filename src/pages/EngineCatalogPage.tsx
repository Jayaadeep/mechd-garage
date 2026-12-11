import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Flame, Search } from 'lucide-react';
import { MechDWordmark } from '../brand';
import { getEnginesCatalog } from '../catalog/catalogClient';
import type { EngineSpec } from '../catalog/schemas';
import { Badge, Button, Card, Skeleton } from '../components/ui';

export function EngineCatalogPage() {
  const [engines, setEngines] = useState<EngineSpec[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    getEnginesCatalog()
      .then((list) => {
        if (active) setEngines(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return engines.slice(0, 60);
    return engines
      .filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.configurationLabel.toLowerCase().includes(q) ||
          e.aspiration.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [engines, query]);

  return (
    <div data-theme="forged" className="min-h-screen bg-[var(--mf-void)] text-[var(--mf-text)]">
      <header className="mf-glass sticky top-0 z-30 border-x-0 border-t-0 px-5 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/">
              <MechDWordmark size="sm" />
            </Link>
            <div className="hidden sm:block text-xs text-[var(--mf-text-muted)]">
              Engine Catalog ({engines.length} profiles)
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/catalog/cars"><Button size="sm" variant="ghost">Cars</Button></Link>
            <Link to="/catalog/models"><Button size="sm" variant="ghost">3D Models</Button></Link>
            <Link to="/app"><Button size="sm" variant="secondary" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>App</Button></Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-5 py-7">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--mf-text-subtle)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search engines (V8, I4, turbo, diesel, boxer, rotary)…"
            className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)] pr-3 pl-10 text-xs text-[var(--mf-text)] outline-none focus:border-[var(--mf-plasma)]"
          />
        </div>

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Card key={n} padding="md" className="space-y-2">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-10 w-full" />
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((eng) => (
              <Card key={eng.id} padding="md" className="flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="ember">
                      <Flame className="h-3 w-3" /> {eng.configurationLabel}
                    </Badge>
                    <span className="font-mono text-[10px] text-[var(--mf-text-muted)]">
                      {eng.cylinders} cyl · {eng.cycle}
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-sm font-bold">{eng.name}</h2>
                  <div className="mt-1 grid grid-cols-2 gap-1 font-mono text-[11px] text-[var(--mf-text-muted)]">
                    <span>
                      Disp: {eng.displacementCc.value ? `${(eng.displacementCc.value / 1000).toFixed(2)} L` : 'unknown'}
                    </span>
                    <span>
                      Power: {eng.powerKw.value ? `${Math.round(eng.powerKw.value * 1.341)} HP` : 'est.'}
                    </span>
                  </div>
                </div>
                <Link to="/studio/default?mode=dyno">
                  <Button size="sm" variant="primary" className="w-full" rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}>
                    Open in PU Dyno
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
