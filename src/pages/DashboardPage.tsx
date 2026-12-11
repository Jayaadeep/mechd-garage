import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronDown,
  Copy,
  Download,
  Edit3,
  Layers,
  LogOut,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge, Button, Card, Modal, Skeleton, toast } from '../components/ui';
import {
  PROJECT_TEMPLATES,
  type ProjectRecord,
  type ProjectTemplateId,
  createProjectFromTemplate,
  deleteProject,
  exportProjectJson,
  saveProject,
  seedStarterProjectsIfEmpty,
} from '../services/projectStore';
import { computeAeroMetrics } from '../simulation/aeroSolver';
import { computeEnginePerformance } from '../simulation/engineMath';
import { useAuthStore } from '../store/useAuthStore';

type SortOption = 'updated' | 'name' | 'speed' | 'power';

function PreviewThumbnail({ project }: { project: ProjectRecord }) {
  if (project.thumbnailDataUrl) {
    return (
      <img
        src={project.thumbnailDataUrl}
        alt={`${project.name} 3D preview`}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  // Fallback vector silhouette reflecting actual build color & aero proportions
  const bodyColor = project.paint.body.color;
  const nose = 62 - project.vehicle.noseHeight * 24;
  const roof = 28 + project.vehicle.cabinRake * 12;
  const tail = 46 + (1 - project.vehicle.tailTaper) * 14;

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0b0e14] via-[#11151b] to-[#07090c] p-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 60% 45%, rgba(56,189,248,0.28), transparent 65%)',
        }}
      />
      <svg viewBox="0 0 240 100" className="w-full max-w-[210px]">
        <line x1="10" y1="82" x2="230" y2="82" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <path
          d={`M 24 72 L 42 ${tail} L 86 ${roof} L 138 ${roof + 6} L 186 ${nose} L 216 70 L 216 76 L 24 76 Z`}
          fill={bodyColor}
          fillOpacity="0.28"
          stroke={bodyColor}
          strokeWidth="2"
        />
        <circle cx="66" cy="74" r="11" fill="#07090c" stroke="#94a3b8" strokeWidth="2" />
        <circle cx="176" cy="74" r="11" fill="#07090c" stroke="#94a3b8" strokeWidth="2" />
      </svg>
      <span className="absolute right-2.5 bottom-2 font-mono text-[10px] text-[var(--mf-text-subtle)]">
        3D Preview Pending
      </span>
    </div>
  );
}

function AnimatedEmptyState({ onNewBuild }: { onNewBuild: () => void }) {
  return (
    <Card elevated padding="lg" className="mx-auto flex max-w-md flex-col items-center py-12 text-center">
      <motion.svg
        viewBox="0 0 220 90"
        className="mb-4 w-48"
        initial={{ opacity: 0.6 }}
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ repeat: Infinity, duration: 2.8 }}
      >
        <motion.path
          d="M 20 66 L 44 42 L 88 26 L 138 30 L 188 52 L 204 66 Z"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeDasharray="6 4"
          animate={{ strokeDashoffset: [0, -40] }}
          transition={{ repeat: Infinity, duration: 3, ease: 'linear' }}
        />
        <circle cx="62" cy="68" r="10" fill="none" stroke="#f97316" strokeWidth="2" />
        <circle cx="166" cy="68" r="10" fill="none" stroke="#f97316" strokeWidth="2" />
      </motion.svg>
      <h3 className="font-display text-lg font-semibold">No builds found</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--mf-text-muted)]">
        Start from an engineering template or import a `.mechora.json` project file.
      </p>
      <Button
        variant="ember"
        className="mt-5"
        leftIcon={<Plus className="h-4 w-4" />}
        onClick={onNewBuild}
      >
        Create new build
      </Button>
    </Card>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const userId = session?.user.id ?? 'guest';

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('updated');

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [selectedTpl, setSelectedTpl] = useState<ProjectTemplateId>('track_hypercar');
  const [newName, setNewName] = useState('');

  const [renameTarget, setRenameTarget] = useState<ProjectRecord | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    void seedStarterProjectsIfEmpty(userId).then((items) => {
      if (mounted) {
        setProjects(items);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [userId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? projects.filter((p) => p.name.toLowerCase().includes(q))
      : [...projects];

    list.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'speed') return b.vehicle.targetSpeedKmh - a.vehicle.targetSpeedKmh;
      if (sortBy === 'power') {
        const pa = computeEnginePerformance(a.engine).peakPowerHp;
        const pb = computeEnginePerformance(b.engine).peakPowerHp;
        return pb - pa;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return list;
  }, [projects, search, sortBy]);

  const handleCreate = async () => {
    const created = await createProjectFromTemplate(userId, selectedTpl, newName);
    setProjects((prev) => [created, ...prev]);
    setNewModalOpen(false);
    setNewName('');
    toast(`Created "${created.name}"`, 'success');
    navigate(`/studio/${created.id}`);
  };

  const handleDuplicate = async (p: ProjectRecord) => {
    const now = new Date().toISOString();
    const copy: ProjectRecord = {
      ...structuredClone(p),
      id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${p.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    const saved = await saveProject(copy);
    setProjects((prev) => [saved, ...prev]);
    toast(`Duplicated "${p.name}"`, 'info');
  };

  const handleDelete = async (p: ProjectRecord) => {
    await deleteProject(p.id);
    setProjects((prev) => prev.filter((item) => item.id !== p.id));
    toast(`Deleted "${p.name}"`, 'info');
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    const updated = await saveProject({ ...renameTarget, name: renameValue.trim() });
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setRenameTarget(null);
    toast('Build renamed', 'success');
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ProjectRecord>;
      if (!parsed.engine || !parsed.vehicle || !parsed.paint) {
        throw new Error('Invalid Mechora project JSON.');
      }
      const now = new Date().toISOString();
      const imported = await saveProject({
        id: `proj_${Date.now().toString(36)}`,
        userId,
        name: parsed.name || file.name.replace(/\.json$/i, ''),
        templateId: 'custom',
        thumbnailDataUrl: parsed.thumbnailDataUrl,
        engine: parsed.engine,
        vehicle: parsed.vehicle,
        paint: parsed.paint,
        createdAt: now,
        updatedAt: now,
      });
      setProjects((prev) => [imported, ...prev]);
      toast(`Imported "${imported.name}"`, 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      data-theme="forged"
      className="mf-noise min-h-screen bg-[var(--mf-void)] text-[var(--mf-text)]"
    >
      {/* Top Bar */}
      <header className="mf-glass-subtle sticky top-0 z-20 border-x-0 border-t-0 px-5 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--mf-radius-md)] border border-[#f97316]/40 bg-gradient-to-br from-[#f97316]/25 to-[#38bdf8]/15">
              <Layers className="h-4 w-4 text-[#fb923c]" />
            </div>
            <div>
              <div className="font-display text-sm font-semibold">Mechora Garage</div>
              <div className="text-[11px] text-[var(--mf-text-muted)]">
                {session?.user.name} · {session?.user.role}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Upload className="h-3.5 w-3.5" />}
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="hidden sm:inline">Import JSON</span>
            </Button>
            <Button
              variant="ember"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setNewModalOpen(true)}
            >
              New build
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={async () => {
                await signOut();
                navigate('/');
              }}
            >
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-5 sm:p-7">
        {/* Title + Search / Sort Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="plasma">IndexedDB Local Garage</Badge>
            <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">
              Saved Engineering Builds
            </h1>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--mf-text-subtle)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search builds…"
                aria-label="Search saved builds"
                className="h-9 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] pr-3 pl-8 text-xs text-[var(--mf-text)] placeholder:text-[var(--mf-text-subtle)]"
              />
            </div>

            <div className="relative">
              <select
                aria-label="Sort builds"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-9 appearance-none rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] pr-8 pl-3 text-xs font-medium text-[var(--mf-text)] cursor-pointer"
              >
                <option value="updated">Sort: Recently Updated</option>
                <option value="name">Sort: Name (A–Z)</option>
                <option value="power">Sort: Peak Power</option>
                <option value="speed">Sort: Target Speed</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--mf-text-muted)]" />
            </div>
          </div>
        </div>

        {/* Grid / Loading / Empty State */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Card key={n} padding="md" className="space-y-3">
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <AnimatedEmptyState onNewBuild={() => setNewModalOpen(true)} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((proj) => {
              const perf = computeEnginePerformance(proj.engine);
              const aero = computeAeroMetrics(proj.vehicle, proj.engine.redlineRpm);
              return (
                <Card
                  key={proj.id}
                  elevated
                  padding="none"
                  className="group flex flex-col overflow-hidden transition-all duration-200 hover:border-[var(--mf-border-strong)]"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/studio/${proj.id}`)}
                    className="relative h-44 w-full overflow-hidden border-b border-[var(--mf-border)] text-left cursor-pointer"
                  >
                    <PreviewThumbnail project={proj} />
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-display text-base font-semibold leading-snug">
                          {proj.name}
                        </h2>
                        <Badge tone="ember">
                          <span className="font-mono">{Math.round(perf.peakPowerHp)} HP</span>
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-2 font-mono text-[11px] text-[var(--mf-text-muted)]">
                        <span>{perf.displacementL.toFixed(2)}L {proj.engine.layout.toUpperCase()}</span>
                        <span>·</span>
                        <span>Cd {aero.cd.toFixed(3)}</span>
                        <span>·</span>
                        <span>Goal {proj.vehicle.targetSpeedKmh} km/h</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[var(--mf-border)] pt-3">
                      <Button
                        variant="plasma"
                        size="sm"
                        rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                        onClick={() => navigate(`/studio/${proj.id}`)}
                      >
                        Open
                      </Button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Rename ${proj.name}`}
                          onClick={() => {
                            setRenameTarget(proj);
                            setRenameValue(proj.name);
                          }}
                          className="rounded p-1.5 text-[var(--mf-text-muted)] hover:bg-[var(--mf-bg-3)] hover:text-[var(--mf-text)] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicate ${proj.name}`}
                          onClick={() => handleDuplicate(proj)}
                          className="rounded p-1.5 text-[var(--mf-text-muted)] hover:bg-[var(--mf-bg-3)] hover:text-[var(--mf-text)] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Export ${proj.name} JSON`}
                          onClick={() => {
                            exportProjectJson(proj);
                            toast('Exported project JSON', 'success');
                          }}
                          className="rounded p-1.5 text-[var(--mf-text-muted)] hover:bg-[var(--mf-bg-3)] hover:text-[var(--mf-text)] cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${proj.name}`}
                          onClick={() => handleDelete(proj)}
                          className="rounded p-1.5 text-[var(--mf-text-muted)] hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* New Build Template Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="New Engineering Build"
        subtitle="Pick a starting architecture to customize in Mechora Studio."
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-build-name" className="text-xs font-medium text-[var(--mf-text-muted)]">
              Project Name (optional)
            </label>
            <input
              id="new-build-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Aero Wedge MK-II"
              className="h-9 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-3 text-sm text-[var(--mf-text)]"
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {PROJECT_TEMPLATES.map((tpl) => {
              const active = selectedTpl === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTpl(tpl.id)}
                  className={`rounded-[var(--mf-radius-md)] border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#f97316] bg-[#f97316]/12'
                      : 'border-[var(--mf-border)] bg-[var(--mf-bg-1)] hover:border-[var(--mf-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold">{tpl.name}</span>
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: tpl.paint.body.color }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--mf-text-muted)]">
                    {tpl.tagline}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setNewModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="ember"
              leftIcon={<Sparkles className="h-4 w-4" />}
              onClick={handleCreate}
            >
              Create & Open Studio
            </Button>
          </div>
        </div>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Build"
      >
        <div className="space-y-4">
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            aria-label="New project name"
            className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-3 text-sm text-[var(--mf-text)]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button variant="ember" onClick={handleRenameSubmit}>
              Save name
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
