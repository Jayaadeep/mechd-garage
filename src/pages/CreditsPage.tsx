import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Database, ExternalLink, Layers, ShieldCheck } from 'lucide-react';
import { BRAND } from '../brand';
import { Badge, Button, Card } from '../components/ui';
import { getCatalogManifest } from '../catalog/catalogClient';
import type { CatalogManifest } from '../catalog/schemas';

export function CreditsPage() {
  const [manifest, setManifest] = useState<CatalogManifest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCatalogManifest()
      .then((m) => {
        if (active) setManifest(m);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load catalog manifest');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--mf-void)] text-[var(--mf-text)] px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--mf-border)] pb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[var(--mf-plasma)]">
              <Database className="h-3.5 w-3.5" />
              Open Data &amp; Attributions
            </div>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
              Data Sources, Licenses &amp; Accuracy Scope
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--mf-text-muted)]">
              Every specification in {BRAND.name} links back to its upstream public dataset, retrieval date, and confidence level. Generated locally from{' '}
              <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-xs">/catalog/manifest.json</code>.
            </p>
          </div>
          <Link to="/">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Button>
          </Link>
        </div>

        {error && (
          <Card padding="md" className="border-red-500/40 text-sm text-red-300">
            {error}
          </Card>
        )}

        {manifest && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card padding="sm">
                <div className="font-mono text-xl font-semibold">
                  {manifest.counts.vehiclesTotal.toLocaleString()}
                </div>
                <div className="text-xs text-[var(--mf-text-muted)]">Indexed Vehicles (Tier A)</div>
              </Card>
              <Card padding="sm">
                <div className="font-mono text-xl font-semibold text-[var(--mf-plasma)]">
                  {manifest.counts.vehiclesOfficialCount.toLocaleString()}
                </div>
                <div className="text-xs text-[var(--mf-text-muted)]">With Official Mass/Dims</div>
              </Card>
              <Card padding="sm">
                <div className="font-mono text-xl font-semibold text-[#fb923c]">
                  {manifest.counts.enginesTotal.toLocaleString()}
                </div>
                <div className="text-xs text-[var(--mf-text-muted)]">
                  Engines ({manifest.counts.engineTemplates} templates)
                </div>
              </Card>
              <Card padding="sm">
                <div className="font-mono text-xl font-semibold">
                  {manifest.counts.vehicleArchetypes} / {manifest.counts.real3dModelsBundled}
                </div>
                <div className="text-xs text-[var(--mf-text-muted)]">
                  Parametric Archetypes / Bundled 3D
                </div>
              </Card>
            </div>

            <section className="space-y-4">
              <h2 className="font-display text-lg font-semibold">Upstream Public Sources</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {manifest.attributions.map((src) => (
                  <Card key={src.id} padding="md" className="flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[var(--mf-text)]">{src.name}</h3>
                        <Badge tone="plasma" className="shrink-0 whitespace-nowrap">
                          {src.recordCount.toLocaleString()} records
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
                        {src.coverageNotes}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--mf-border)] pt-3 text-xs text-[var(--mf-text-muted)]">
                      <span>
                        License: <strong className="text-[var(--mf-text)]">{src.license}</strong>
                      </span>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--mf-plasma)] hover:underline"
                      >
                        Source <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </Card>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--mf-plasma)]" />
                <h2 className="font-display text-lg font-semibold">
                  Sharded Runtime Architecture ({manifest.counts.shardsCount} shards)
                </h2>
              </div>
              <Card padding="sm" className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-[var(--mf-border)] text-[var(--mf-text-muted)]">
                      <th className="px-3 py-2">Shard</th>
                      <th className="px-3 py-2">Coverage</th>
                      <th className="px-3 py-2 text-right">Records</th>
                      <th className="px-3 py-2 text-right">Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manifest.shards.map((sh) => (
                      <tr key={sh.id} className="border-b border-[var(--mf-border)]/50 last:border-0">
                        <td className="px-3 py-1.5 text-[var(--mf-text)]">{sh.id}</td>
                        <td className="px-3 py-1.5 font-sans text-[var(--mf-text-muted)]">{sh.label}</td>
                        <td className="px-3 py-1.5 text-right">{sh.count.toLocaleString()}</td>
                        <td className="px-3 py-1.5 text-right text-[var(--mf-text-muted)]">
                          {(sh.bytes / (1024 * 1024)).toFixed(2)} MB
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </section>

            <Card padding="md" className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Honest Scope &amp; Legal Commitments
              </div>
              <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--mf-text-muted)]">
                <li>
                  No manufacturer badges, logos, or trademarked liveries are painted onto generic Tier B parametric bodies.
                </li>
                <li>
                  Missing official numbers are either displayed as <code className="text-[var(--mf-text)]">unknown</code> or transparently tagged <code className="text-[var(--mf-text)]">Estimated</code> from vehicle body class baselines.
                </li>
                <li>
                  External CAD assets (GrabCAD) are never bundled or re-hosted; only local user-owned imports and OAuth Sketchfab API downloads with full attribution are supported.
                </li>
              </ul>
              <p className="pt-1 font-mono text-[11px] text-[var(--mf-text-muted)]">
                Manifest generated at {manifest.generatedAt}
              </p>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
