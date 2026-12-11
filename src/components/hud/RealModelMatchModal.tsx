import { useEffect, useState } from 'react';
import { BRAND } from '../../brand';
import {
  Box,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Lock,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  type SketchfabModelItem,
  clearSketchfabCredentials,
  downloadSketchfabGlb,
  getSketchfabAuthState,
  getSketchfabOAuthUrl,
  searchSketchfabModels,
  setSketchfabCredentials,
} from '../../services/sketchfabService';
import {
  type LocalModelMeta,
  listLocalModels,
  saveLocalModelFile,
} from '../../services/localModelStore';
import { useStudioStore } from '../../store/useStudioStore';
import { Button, Card, Modal, toast } from '../ui';

const QUICK_SEARCH_PRESETS = [
  'Audi R8',
  '2002 Honda Civic',
  'Porsche 911',
  'BMW M3',
  'Toyota Supra',
  'Nissan GT-R',
  'Mercedes AMG GT',
  'Lamborghini Huracan',
];

export function RealModelMatchModal({
  open,
  onClose,
  initialQuery = 'Audi R8',
}: {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
}) {
  const projectName = useStudioStore((s) => s.projectName);
  const updateVehicle = useStudioStore((s) => s.updateVehicle);
  const setProjectMeta = useStudioStore((s) => s.setProjectMeta);

  const [tab, setTab] = useState<'sketchfab' | 'upload'>('sketchfab');
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SketchfabModelItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<SketchfabModelItem | null>(null);
  const [downloadingUid, setDownloadingUid] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState('');

  const [auth, setAuth] = useState(() => getSketchfabAuthState());
  const [showAuthBox, setShowAuthBox] = useState(false);
  const [tokenInput, setTokenInput] = useState('');

  const [localModels, setLocalModels] = useState<LocalModelMeta[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultQ =
      projectName &&
      !/^(Forge Arc|Apex Hill|Untitled|Blank|Streamliner|Track Hypercar)/i.test(projectName)
        ? projectName
        : initialQuery;
    setQuery(defaultQ);
    setAuth(getSketchfabAuthState());
    void listLocalModels().then(setLocalModels);
    void runSearch(defaultQ);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function runSearch(q: string) {
    const clean = q.trim();
    if (!clean) return;
    setSearching(true);
    setSearchErr(null);
    try {
      const list = await searchSketchfabModels(clean, { count: 9 });
      setResults(list);
    } catch (err) {
      setSearchErr(err instanceof Error ? err.message : 'Sketchfab search failed');
    } finally {
      setSearching(false);
    }
  }

  async function handleLoadIntoStudio(item: SketchfabModelItem) {
    setDownloadingUid(item.uid);
    setDownloadStatus('Preparing download…');
    try {
      const { idbUrl, detail } = await downloadSketchfabGlb(item, (msg) =>
        setDownloadStatus(msg)
      );
      updateVehicle({
        customModelUrl: idbUrl,
        customModelTitle: detail.name,
        customModelAuthor: detail.authorName,
        customModelAuthorUrl: detail.authorUrl,
        customModelLicense: detail.licenseLabel,
        customModelLicenseUrl: detail.licenseUrl,
        customModelPageUrl: detail.viewerUrl,
        customModelOrigin: 'sketchfab',
        customModelViewOnly: detail.viewOnly,
        sourceLabel: `${detail.authorName} (${detail.licenseLabel}) · Sketchfab`,
      });
      if (/^(Forge Arc|Untitled|Blank)/i.test(projectName)) {
        setProjectMeta({ projectName: detail.name });
      }
      toast(`Loaded "${detail.name}" by ${detail.authorName} into Studio`, 'success');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download failed';
      if (msg === 'SKETCHFAB_AUTH_REQUIRED' || msg === 'SKETCHFAB_AUTH_INVALID') {
        setShowAuthBox(true);
        toast(
          msg === 'SKETCHFAB_AUTH_INVALID'
            ? 'Sketchfab token was rejected. Please re-enter your token or log in.'
            : 'Connect your free Sketchfab account (API token or OAuth) to download GLB files.',
          'error'
        );
      } else {
        toast(msg, 'error');
      }
    } finally {
      setDownloadingUid(null);
      setDownloadStatus('');
    }
  }

  async function handleFileUpload(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const meta = await saveLocalModelFile(file);
      updateVehicle({
        customModelUrl: `idb://${meta.id}`,
        customModelTitle: meta.name,
        customModelAuthor: 'Local Student CAD',
        customModelLicense: 'Private Local File',
        customModelOrigin: 'user_local',
        customModelViewOnly: false,
        sourceLabel: `Local ${meta.format.toUpperCase()} (${meta.name})`,
      });
      toast(`Imported ${meta.name} privately in your browser`, 'success');
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to import local file', 'error');
    } finally {
      setUploading(false);
    }
  }

  const oauthUrl = getSketchfabOAuthUrl();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Load Real 3D Car Model"
      subtitle="Search downloadable Creative Commons GLB models via Sketchfab Data API or import your own private CAD file (.glb / .gltf / .stl / .obj)."
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Tabs + Sketchfab Auth Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--mf-border)] pb-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('sketchfab')}
              className={`rounded-[var(--mf-radius-sm)] px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'sketchfab'
                  ? 'bg-[#ffc7a8]/15 text-[#ffc7a8]'
                  : 'text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
              }`}
            >
              Sketchfab Real 3D Search
            </button>
            <button
              type="button"
              onClick={() => setTab('upload')}
              className={`rounded-[var(--mf-radius-sm)] px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'upload'
                  ? 'bg-[#ffc7a8]/15 text-[#ffc7a8]'
                  : 'text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
              }`}
            >
              Upload Your CAD (.GLB / .STL / .OBJ)
            </button>
          </div>

          <div className="flex items-center gap-2">
            {auth.connected ? (
              <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Sketchfab Connected ({auth.maskedToken})</span>
                <button
                  type="button"
                  onClick={() => {
                    clearSketchfabCredentials();
                    setAuth(getSketchfabAuthState());
                  }}
                  className="ml-1 underline hover:text-white cursor-pointer"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowAuthBox((v) => !v)}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Connect Sketchfab Account
              </Button>
            )}
          </div>
        </div>

        {/* Auth Panel (OAuth or Free Personal API Token) */}
        {showAuthBox && (
          <Card padding="md" className="space-y-2.5 border-[#ffc7a8]/30 bg-[#1a1816]">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--mf-text)]">
                Sketchfab Download Authentication (Client-Only)
              </div>
              <a
                href="https://sketchfab.com/settings/password"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#ffc7a8] hover:underline"
              >
                Get free API Token from Sketchfab Settings
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--mf-text-muted)]">
              Sketchfab requires your own free account token to run the official GLB Download API. Your token is stored only in your browser localStorage and sent directly to <code className="text-[var(--mf-text)]">api.sketchfab.com</code>.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {oauthUrl && (
                <a href={oauthUrl}>
                  <Button size="sm" variant="primary">
                    Log in with Sketchfab OAuth
                  </Button>
                </a>
              )}
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste your Sketchfab Personal API Token…"
                className="min-w-[240px] flex-1 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-2.5 py-1.5 text-xs text-[var(--mf-text)] outline-none focus:border-[#ffc7a8]"
              />
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  if (!tokenInput.trim()) return;
                  setSketchfabCredentials(tokenInput.trim(), 'token');
                  setAuth(getSketchfabAuthState());
                  setTokenInput('');
                  setShowAuthBox(false);
                  toast('Sketchfab token saved locally', 'success');
                }}
              >
                Save Token
              </Button>
            </div>
          </Card>
        )}

        {tab === 'sketchfab' ? (
          <div className="space-y-3">
            {/* Search input + quick make/model pills */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--mf-text-subtle)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search real car model (e.g. Audi R8, 2002 Honda Civic, Porsche 911)…"
                  className="h-9 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)] pr-3 pl-9 text-xs text-[var(--mf-text)] outline-none focus:border-[#ffc7a8]"
                />
              </div>
              <Button type="submit" size="sm" variant="primary" disabled={searching}>
                {searching ? 'Searching…' : 'Search Sketchfab'}
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_SEARCH_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setQuery(preset);
                    void runSearch(preset);
                  }}
                  className="rounded-full border border-[var(--mf-border)] bg-[var(--mf-bg-2)] px-2.5 py-1 text-[10px] text-[var(--mf-text-muted)] hover:border-[#ffc7a8]/50 hover:text-[var(--mf-text)] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
              <span className="ml-auto text-[10px] text-[var(--mf-text-subtle)]">
                Filter: downloadable · CC0 / CC-BY / CC-BY-SA (NC excluded)
              </span>
            </div>

            {searchErr && (
              <Card padding="sm" className="border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
                {searchErr}
              </Card>
            )}

            {/* Embedded interactive 3D preview (0 login required!) */}
            {previewItem && (
              <Card padding="sm" className="space-y-2 border-[#ffc7a8]/40 bg-[#121110]">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="truncate font-semibold text-[var(--mf-text)]">
                    Interactive Sketchfab Preview: {previewItem.name}{' '}
                    <span className="font-normal text-[var(--mf-text-muted)]">
                      by {previewItem.authorName} · {previewItem.licenseLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={downloadingUid === previewItem.uid}
                      onClick={() => void handleLoadIntoStudio(previewItem)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingUid === previewItem.uid ? downloadStatus || 'Loading…' : 'Load into Studio'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => setPreviewItem(null)}
                      className="rounded px-2 py-1 text-[11px] text-[var(--mf-text-muted)] hover:text-white cursor-pointer"
                    >
                      Close Preview
                    </button>
                  </div>
                </div>
                <iframe
                  title={previewItem.name}
                  src={previewItem.embedUrl}
                  allow="autoplay; fullscreen; xr-spatial-tracking"
                  className="h-64 w-full rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-black"
                />
              </Card>
            )}

            {/* Search results grid */}
            <div className="grid max-h-[340px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
              {results.map((item) => (
                <Card key={item.uid} padding="sm" className="flex flex-col justify-between gap-2">
                  <div>
                    <div className="relative mb-2 h-28 overflow-hidden rounded-[var(--mf-radius-sm)] bg-[#141312]">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[11px] text-[var(--mf-text-subtle)]">
                          No preview
                        </div>
                      )}
                      <span className="absolute top-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] text-[#ffc7a8]">
                        {item.licenseLabel}
                      </span>
                      {item.viewOnly && (
                        <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded bg-amber-500/85 px-1.5 py-0.5 text-[9px] font-semibold text-black">
                          <Lock className="h-2.5 w-2.5" /> View-only
                        </span>
                      )}
                    </div>
                    <h4 className="truncate font-display text-xs font-semibold text-[var(--mf-text)]" title={item.name}>
                      {item.name}
                    </h4>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] text-[var(--mf-text-muted)]">
                      <a
                        href={item.authorUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate hover:text-white hover:underline"
                      >
                        by {item.authorName}
                      </a>
                      <span className="shrink-0 font-mono">{Math.round(item.faceCount / 1000)}k tris</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="flex-1"
                      onClick={() => setPreviewItem(item)}
                    >
                      <Eye className="h-3 w-3" />
                      Preview 3D
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      disabled={downloadingUid === item.uid}
                      onClick={() => void handleLoadIntoStudio(item)}
                    >
                      <Sparkles className="h-3 w-3" />
                      {downloadingUid === item.uid ? 'Loading…' : 'Use in Studio'}
                    </Button>
                  </div>
                </Card>
              ))}
              {!searching && results.length === 0 && !searchErr && (
                <div className="col-span-full py-10 text-center text-xs text-[var(--mf-text-muted)]">
                  No matching downloadable CC0 / CC-BY models found. Try another make or model name.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--mf-border)] pt-2 text-[10px] text-[var(--mf-text-subtle)]">
              <span>Models provided by Sketchfab · Attribution automatically displayed in Studio</span>
              <a
                href="https://grabcad.com/library?softwares=step-slash-iges&query=car"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[var(--mf-text-muted)] hover:text-white"
              >
                Browse engineering CAD on GrabCAD (import local GLB/STL/OBJ)
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--mf-radius-lg)] border-2 border-dashed border-[var(--mf-border-strong)] bg-[var(--mf-bg-2)]/70 px-6 py-8 text-center hover:border-[#ffc7a8]">
              <Upload className="h-7 w-7 text-[#ffc7a8]" />
              <div className="font-display text-sm font-semibold text-[var(--mf-text)]">
                {uploading ? 'Importing into IndexedDB…' : 'Drop or select a .GLB, .GLTF, .STL, or .OBJ car model'}
              </div>
              <p className="max-w-md text-xs text-[var(--mf-text-muted)]">
                Your CAD file stays 100% private inside your browser&apos;s IndexedDB storage. {BRAND.name} auto-centers, scales to your wheelbase, detects wheels for spin, and auto-splits parts for Sketch inspection.
              </p>
              <input
                type="file"
                accept=".glb,.gltf,.stl,.obj"
                onChange={(e) => void handleFileUpload(e.target.files)}
                className="hidden"
              />
            </label>

            {localModels.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--mf-text)]">
                  Previously Saved Browser Models ({localModels.length})
                </div>
                <div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
                  {localModels.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        updateVehicle({
                          customModelUrl: `idb://${m.id}`,
                          customModelTitle: m.name,
                          customModelAuthor: m.author ?? 'Local Student CAD',
                          customModelLicense: m.license ?? 'Private Local File',
                          customModelOrigin:
                            m.origin === 'sketchfab_cache' ? 'sketchfab' : 'user_local',
                          customModelViewOnly: m.viewOnly,
                          sourceLabel: m.name,
                        });
                        toast(`Switched Studio model to ${m.name}`, 'success');
                        onClose();
                      }}
                      className="flex items-center justify-between rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)] px-3 py-2 text-left text-xs hover:border-[#ffc7a8] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[var(--mf-text)]">{m.name}</div>
                        <div className="text-[10px] text-[var(--mf-text-muted)]">
                          {m.format.toUpperCase()} · {(m.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                        </div>
                      </div>
                      <Box className="h-4 w-4 shrink-0 text-[#ffc7a8]" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
