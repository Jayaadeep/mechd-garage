import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Lock,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { BRAND } from '../brand';
import { getBundledCc0Models } from '../catalog/catalogClient';
import type { ModelAsset } from '../catalog/schemas';
import { Badge, Button, Card, Modal, toast } from '../components/ui';
import {
  type LocalModelMeta,
  deleteLocalModel,
  listLocalModels,
  saveLocalModelFile,
} from '../services/localModelStore';
import {
  createProjectFromBundledModel,
  createProjectFromLocalModel,
  createProjectFromSketchfabModel,
} from '../services/projectStore';
import {
  type SketchfabModelItem,
  clearSketchfabCredentials,
  consumeSketchfabOAuthHash,
  downloadSketchfabGlb,
  getSketchfabAuthState,
  getSketchfabOAuthUrl,
  searchSketchfabModels,
  setSketchfabCredentials,
} from '../services/sketchfabService';
import { useAuthStore } from '../store/useAuthStore';

const POPULAR_REAL_CARS = [
  'Audi R8',
  '2002 Honda Civic',
  'Porsche 911 GT3',
  'BMW M3',
  'Toyota Supra MK4',
  'Nissan Skyline GT-R',
  'Mazda RX-7',
  'Ford Mustang GT',
];

export function ModelsCatalogPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const session = useAuthStore((s) => s.session);
  const userId = session?.user.id ?? 'guest';

  const initialTab =
    searchParams.get('tab') === 'upload'
      ? 'upload'
      : searchParams.get('tab') === 'cc0'
        ? 'cc0'
        : 'sketchfab';
  const [tab, setTab] = useState<'sketchfab' | 'upload' | 'cc0'>(initialTab);
  const [query, setQuery] = useState(searchParams.get('q') || 'Audi R8');
  const [results, setResults] = useState<SketchfabModelItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<SketchfabModelItem | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [statusLabel, setStatusLabel] = useState('');

  const [auth, setAuth] = useState(() => getSketchfabAuthState());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState('');

  const [localModels, setLocalModels] = useState<LocalModelMeta[]>([]);
  const [cc0Models, setCc0Models] = useState<ModelAsset[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (consumeSketchfabOAuthHash()) {
      setAuth(getSketchfabAuthState());
      toast('Signed in to Sketchfab via OAuth', 'success');
    }
    void listLocalModels().then(setLocalModels);
    void getBundledCc0Models().then(setCc0Models);
    void handleSearch(searchParams.get('q') || 'Audi R8');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch(q: string) {
    const clean = q.trim();
    if (!clean) return;
    setSearching(true);
    setSearchErr(null);
    try {
      const items = await searchSketchfabModels(clean, { count: 12 });
      setResults(items);
    } catch (err) {
      setSearchErr(err instanceof Error ? err.message : 'Sketchfab API search failed');
    } finally {
      setSearching(false);
    }
  }

  async function handleOpenSketchfabModel(item: SketchfabModelItem) {
    setBusyUid(item.uid);
    setStatusLabel('Connecting…');
    try {
      const { idbUrl, detail } = await downloadSketchfabGlb(item, (msg) =>
        setStatusLabel(msg)
      );
      const proj = await createProjectFromSketchfabModel(userId, {
        idbUrl,
        name: detail.name,
        authorName: detail.authorName,
        authorUrl: detail.authorUrl,
        licenseLabel: detail.licenseLabel,
        licenseUrl: detail.licenseUrl,
        viewerUrl: detail.viewerUrl,
        viewOnly: detail.viewOnly,
      });
      await listLocalModels().then(setLocalModels);
      toast(`Opening "${detail.name}" in Studio`, 'success');
      navigate(`/studio/${proj.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load model';
      if (msg === 'SKETCHFAB_AUTH_REQUIRED' || msg === 'SKETCHFAB_AUTH_INVALID') {
        setAuthModalOpen(true);
        toast('Please connect your free Sketchfab token / OAuth first to download GLB files.', 'error');
      } else {
        toast(msg, 'error');
      }
    } finally {
      setBusyUid(null);
      setStatusLabel('');
    }
  }

  async function handleLocalFileSelect(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const meta = await saveLocalModelFile(file);
      const refreshed = await listLocalModels();
      setLocalModels(refreshed);
      const proj = await createProjectFromLocalModel(userId, {
        idbUrl: `idb://${meta.id}`,
        name: meta.name,
        format: meta.format,
      });
      toast(`Imported ${meta.name} into local IndexedDB`, 'success');
      navigate(`/studio/${proj.id}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unsupported CAD file', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleOpenLocal(meta: LocalModelMeta) {
    const proj = await createProjectFromLocalModel(userId, {
      idbUrl: `idb://${meta.id}`,
      name: meta.name,
      format: meta.format,
    });
    navigate(`/studio/${proj.id}`);
  }

  async function handleOpenCc0(model: ModelAsset) {
    const proj = await createProjectFromBundledModel(userId, model);
    navigate(`/studio/${proj.id}`);
  }

  const oauthUrl = getSketchfabOAuthUrl();

  return (
    <div className="min-h-screen bg-[var(--mf-bg-0)] text-[var(--mf-text)]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--mf-border)] bg-[var(--mf-bg-0)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <div className="h-4 w-px bg-[var(--mf-border)]" />
            <div>
              <h1 className="font-display text-base font-bold tracking-tight">
                Real 3D Model Library{' '}
                <span className="font-mono text-xs font-normal text-[#ffc7a8]">
                  Tier C · Sketchfab + Local CAD
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/catalog/cars">
              <Button size="sm" variant="ghost">
                Car Spec Catalog (27,374)
              </Button>
            </Link>
            <Link to="/credits">
              <Button size="sm" variant="ghost">
                Credits &amp; Licenses
              </Button>
            </Link>
            {auth.connected ? (
              <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Sketchfab Connected</span>
                <button
                  type="button"
                  onClick={() => {
                    clearSketchfabCredentials();
                    setAuth(getSketchfabAuthState());
                  }}
                  className="underline hover:text-white cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setAuthModalOpen(true)}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Connect Sketchfab
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--mf-border)] pb-3">
          <button
            type="button"
            onClick={() => setTab('sketchfab')}
            className={`rounded-[var(--mf-radius-md)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'sketchfab'
                ? 'bg-[#ffc7a8] text-[#141312]'
                : 'border border-[var(--mf-border)] bg-[var(--mf-bg-2)] text-[var(--mf-text-muted)] hover:text-white'
            }`}
          >
            Community Real Cars (Sketchfab API)
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`rounded-[var(--mf-radius-md)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'upload'
                ? 'bg-[#ffc7a8] text-[#141312]'
                : 'border border-[var(--mf-border)] bg-[var(--mf-bg-2)] text-[var(--mf-text-muted)] hover:text-white'
            }`}
          >
            Import Your Own CAD (.GLB / .STL / .OBJ)
          </button>
          <button
            type="button"
            onClick={() => setTab('cc0')}
            className={`rounded-[var(--mf-radius-md)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'cc0'
                ? 'bg-[#ffc7a8] text-[#141312]'
                : 'border border-[var(--mf-border)] bg-[var(--mf-bg-2)] text-[var(--mf-text-muted)] hover:text-white'
            }`}
          >
            Bundled Starter Kits ({cc0Models.length}) · Game-style
          </button>
        </div>

        {/* TAB 1: Sketchfab Real Car Search */}
        {tab === 'sketchfab' && (
          <div className="space-y-5">
            <Card padding="md" className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSearch(query);
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--mf-text-subtle)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search exact car model (e.g. Audi R8, 2002 Honda Civic, Porsche 911)…"
                    className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] pr-3 pl-10 text-sm text-[var(--mf-text)] outline-none focus:border-[#ffc7a8]"
                  />
                </div>
                <Button type="submit" variant="primary" disabled={searching}>
                  {searching ? 'Searching Sketchfab…' : 'Search Real 3D Models'}
                </Button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5">
                {POPULAR_REAL_CARS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setQuery(label);
                      void handleSearch(label);
                    }}
                    className="rounded-full border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-3 py-1 text-[11px] text-[var(--mf-text-muted)] hover:border-[#ffc7a8]/60 hover:text-white cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
                <span className="ml-auto text-[11px] text-[var(--mf-text-subtle)]">
                  Models provided by Sketchfab · Official v3 Data + Download API · CC0 / CC-BY / CC-BY-SA
                </span>
              </div>
            </Card>

            {searchErr && (
              <Card padding="md" className="border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
                {searchErr}
              </Card>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((item) => (
                <Card key={item.uid} padding="md" className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="relative mb-3 h-44 overflow-hidden rounded-[var(--mf-radius-md)] bg-[#141312]">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.name}
                          className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-[var(--mf-text-subtle)]">
                          No Thumbnail
                        </div>
                      )}
                      <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] text-[#ffc7a8]">
                        {item.licenseLabel}
                      </span>
                      {item.viewOnly && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded bg-amber-500/90 px-2 py-0.5 text-[10px] font-semibold text-black">
                          <Lock className="h-3 w-3" /> View-only
                        </span>
                      )}
                    </div>

                    <h3 className="truncate font-display text-sm font-semibold text-[var(--mf-text)]" title={item.name}>
                      {item.name}
                    </h3>
                    <div className="mt-1 flex items-center justify-between text-xs text-[var(--mf-text-muted)]">
                      <a
                        href={item.authorUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate hover:text-white hover:underline"
                      >
                        Author: {item.authorName}
                      </a>
                      <span className="shrink-0 font-mono text-[11px]">
                        {Math.round(item.faceCount / 1000)}k faces
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="flex-1"
                      onClick={() => setPreviewItem(item)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview 3D
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      disabled={busyUid === item.uid}
                      onClick={() => void handleOpenSketchfabModel(item)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {busyUid === item.uid ? statusLabel || 'Loading…' : 'Open in Studio'}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: Private Local CAD Upload + GrabCAD link */}
        {tab === 'upload' && (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card padding="lg" className="space-y-4 lg:col-span-2">
              <h2 className="font-display text-base font-bold">
                Private Browser CAD Import (.GLB, .GLTF, .STL, .OBJ)
              </h2>
              <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
                Students and engineers can load any personal CAD mesh or exported car design directly into {BRAND.name}. Files stay inside your browser&apos;s IndexedDB database and are never uploaded to any remote server.
              </p>

              <label className="flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[var(--mf-radius-lg)] border-2 border-dashed border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-6 py-12 text-center hover:border-[#ffc7a8]">
                <Upload className="h-8 w-8 text-[#ffc7a8]" />
                <div className="font-display text-sm font-semibold">
                  {uploading ? 'Storing locally…' : 'Click or drag & drop .GLB / .GLTF / .STL / .OBJ'}
                </div>
                <span className="text-xs text-[var(--mf-text-subtle)]">
                  Auto-centers at origin, detects wheels, and prepares Sketch part explosion
                </span>
                <input
                  type="file"
                  accept=".glb,.gltf,.stl,.obj"
                  onChange={(e) => void handleLocalFileSelect(e.target.files)}
                  className="hidden"
                />
              </label>

              {localModels.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--mf-text-subtle)]">
                    Saved in Browser IndexedDB ({localModels.length})
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {localModels.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)] p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[var(--mf-text)]">{m.name}</div>
                          <div className="text-[10px] text-[var(--mf-text-muted)]">
                            {m.format.toUpperCase()} · {(m.sizeBytes / (1024 * 1024)).toFixed(2)} MB ·{' '}
                            {m.origin === 'sketchfab_cache' ? 'Sketchfab Cache' : 'Local CAD'}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button size="sm" variant="primary" onClick={() => void handleOpenLocal(m)}>
                            Open
                          </Button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteLocalModel(m.id);
                              setLocalModels(await listLocalModels());
                            }}
                            title="Delete from IndexedDB"
                            className="rounded p-1.5 text-[var(--mf-text-muted)] hover:bg-white/10 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card padding="lg" className="space-y-3">
              <Badge tone="plasma">External Engineering Libraries</Badge>
              <h3 className="font-display text-sm font-bold">GrabCAD Community</h3>
              <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
                GrabCAD terms allow personal, internal student study only and prohibit re-hosting or redistribution. Download your study model on GrabCAD, export it to <code className="text-[var(--mf-text)]">.glb</code> / <code className="text-[var(--mf-text)]">.stl</code> / <code className="text-[var(--mf-text)]">.obj</code>, and drop it into {BRAND.name} privately on the left.
              </p>
              <a
                href="https://grabcad.com/library?query=car%20chassis"
                target="_blank"
                rel="noreferrer"
                className="block"
              >
                <Button size="sm" variant="secondary" className="w-full">
                  Open GrabCAD Library
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </a>
            </Card>
          </div>
        )}

        {/* TAB 3: Bundled CC0 / MIT Starter Pack */}
        {tab === 'cc0' && (
          <div className="space-y-4">
            <Card padding="sm" className="text-xs text-[var(--mf-text-muted)]">
              Stylized <strong className="text-white">Game-style</strong> starter models bundled locally with verified CC0 / MIT licenses (Quaternius &amp; Khronos glTF Sample Assets). Ready offline with zero login.
            </Card>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cc0Models.map((m) => (
                <Card key={m.id} padding="md" className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="neutral">{m.license}</Badge>
                      <span className="font-mono text-[10px] text-[var(--mf-text-subtle)]">
                        Game-style · GLB
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-sm font-bold text-[var(--mf-text)]">
                      {m.name}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--mf-text-muted)]">
                      Author: {m.author} · Category: {m.category}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => void handleOpenCc0(m)}
                  >
                    <Box className="h-3.5 w-3.5" />
                    Open in Studio
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </Card>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Interactive 3D Sketchfab Preview Modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.name ?? '3D Preview'}
        subtitle={
          previewItem
            ? `by ${previewItem.authorName} · ${previewItem.licenseLabel} · Models provided by Sketchfab`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {previewItem && (
          <div className="space-y-3">
            <iframe
              title={previewItem.name}
              src={previewItem.embedUrl}
              allow="autoplay; fullscreen; xr-spatial-tracking"
              className="h-[420px] w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-black"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <a
                href={previewItem.viewerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[var(--mf-text-muted)] hover:text-white"
              >
                View original on Sketchfab <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <Button
                size="sm"
                variant="primary"
                disabled={busyUid === previewItem.uid}
                onClick={() => void handleOpenSketchfabModel(previewItem)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {busyUid === previewItem.uid ? statusLabel || 'Downloading…' : 'Load into Studio'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sketchfab Auth Modal */}
      <Modal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Connect Your Free Sketchfab Account"
        subtitle="Required by Sketchfab's official Download API to stream downloadable GLB car files directly into your browser."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs text-[var(--mf-text-muted)]">
          {oauthUrl && (
            <div className="space-y-2">
              <a href={oauthUrl} className="block">
                <Button variant="primary" className="w-full">
                  Sign in via Sketchfab OAuth2
                </Button>
              </a>
            </div>
          )}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--mf-text)]">
                Option: Personal Sketchfab API Token
              </span>
              <a
                href="https://sketchfab.com/settings/password"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#ffc7a8] hover:underline"
              >
                Copy from Sketchfab Settings <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="text-[11px] leading-relaxed">
              Log in to Sketchfab (free tier), open <strong>Settings → Password &amp; API</strong>, copy your 32-character API Token, and paste it here. It never leaves your browser.
            </p>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste Sketchfab API token…"
              className="h-9 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-3 text-xs text-[var(--mf-text)] outline-none focus:border-[#ffc7a8]"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setAuthModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!tokenInput.trim()) return;
                  setSketchfabCredentials(tokenInput.trim(), 'token');
                  setAuth(getSketchfabAuthState());
                  setTokenInput('');
                  setAuthModalOpen(false);
                  toast('Sketchfab connected! Click Open in Studio on any model.', 'success');
                }}
              >
                Save Token
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
