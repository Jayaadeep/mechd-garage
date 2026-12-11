import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, ExternalLink, PanelLeftOpen, PanelRightOpen, X } from 'lucide-react';
import type * as THREE from 'three';
import { Viewport3D } from './components/canvas/Viewport3D';
import { AeroBalanceWidget } from './components/hud/AeroBalanceWidget';
import { BuilderSidebar } from './components/hud/BuilderSidebar';
import { CommandPalette } from './components/hud/CommandPalette';
import { CompareModal } from './components/hud/CompareModal';
import { GuidedTour } from './components/hud/GuidedTour';
import { MultiChannelTrace } from './components/hud/MultiChannelTrace';
import { RealModelMatchModal } from './components/hud/RealModelMatchModal';
import { ShortcutsModal } from './components/hud/ShortcutsModal';
import { TelemetryBar } from './components/hud/TelemetryBar';
import { TopNav } from './components/hud/TopNav';
import { SketchViewportOverlay } from './components/sketch/SketchViewportOverlay';
import { Badge, Card, toast } from './components/ui';
import { engineAudio } from './lib/engineAudio';
import type { ViewportCaptureHandle } from './lib/exporters';
import {
  type ProjectRecord,
  createProjectFromTemplate,
  getProjectById,
  saveProject,
} from './services/projectStore';
import type { WorkerInboundMessage } from './simulation/simWorker';
import { useAuthStore } from './store/useAuthStore';
import { type LiveTelemetry, useStudioStore } from './store/useStudioStore';

export function App() {
  const { id: routeProjectId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const session = useAuthStore((s) => s.session);
  const userId = session?.user.id ?? 'guest';

  const mode = useStudioStore((s) => s.mode);
  const showCfdHeatmap = useStudioStore((s) => s.showCfdHeatmap);
  const audioEnabled = useStudioStore((s) => s.audioEnabled);
  const simRunning = useStudioStore((s) => s.simRunning);
  const throttle = useStudioStore((s) => s.throttle);
  const manualRpm = useStudioStore((s) => s.manualRpm);
  const dynoAutoSweep = useStudioStore((s) => s.dynoAutoSweep);
  const engine = useStudioStore((s) => s.engine);
  const vehicle = useStudioStore((s) => s.vehicle);
  const paint = useStudioStore((s) => s.paint);
  const leftPanelCollapsed = useStudioStore((s) => s.leftPanelCollapsed);
  const rightPanelCollapsed = useStudioStore((s) => s.rightPanelCollapsed);
  const rightPanelWidth = useStudioStore((s) => s.rightPanelWidth);
  const resetSimulationTrigger = useStudioStore((s) => s.resetSimulationTrigger);

  const setTelemetry = useStudioStore((s) => s.setTelemetry);
  const loadProjectSnapshot = useStudioStore((s) => s.loadProjectSnapshot);
  const setProjectMeta = useStudioStore((s) => s.setProjectMeta);
  const setShellState = useStudioStore((s) => s.setShellState);
  const setMode = useStudioStore((s) => s.setMode);
  const setSimRunning = useStudioStore((s) => s.setSimRunning);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const [mobileBuilderOpen, setMobileBuilderOpen] = useState(false);
  const [mobileTelemetryOpen, setMobileTelemetryOpen] = useState(false);
  const [realModelModalOpen, setRealModelModalOpen] = useState(false);

  const activeRecordRef = useRef<ProjectRecord | null>(null);
  const hydratedProjectRef = useRef(false);
  const draggingDockRef = useRef<'left' | 'right' | null>(null);

  const isSketch = mode === 'sketch';

  const workerRef = useRef<Worker | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureRef = useRef<ViewportCaptureHandle | null>(null);

  // Global keyboard shortcuts (Cmd/Ctrl+K, Undo/Redo, 1-4 modes, [, ], Space, ?)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShellState({ commandPaletteOpen: !useStudioStore.getState().commandPaletteOpen });
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (inInput) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (inInput) return;

      if (e.key === '1') setMode('sketch');
      else if (e.key === '2') setMode('paint');
      else if (e.key === '3') setMode('dyno');
      else if (e.key === '4') setMode('windtunnel');
      else if (e.key === '[') {
        setShellState({ leftPanelCollapsed: !useStudioStore.getState().leftPanelCollapsed });
      } else if (e.key === ']') {
        setShellState({ rightPanelCollapsed: !useStudioStore.getState().rightPanelCollapsed });
      } else if (e.key === '?') {
        setShellState({ shortcutsOpen: !useStudioStore.getState().shortcutsOpen });
      } else if (e.code === 'Space' && useStudioStore.getState().mode !== 'sketch') {
        e.preventDefault();
        setSimRunning(!useStudioStore.getState().simRunning);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setShellState, setMode, setSimRunning, undo, redo]);

  // Drag-resize mouse handlers for desktop docks
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!draggingDockRef.current) return;
      if (draggingDockRef.current === 'left') {
        const w = Math.max(240, Math.min(400, e.clientX));
        setShellState({ leftPanelWidth: w });
      } else {
        const w = Math.max(256, Math.min(420, window.innerWidth - e.clientX));
        setShellState({ rightPanelWidth: w });
      }
    };
    const onMouseUp = () => {
      draggingDockRef.current = null;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [setShellState]);

  // Load project from IndexedDB or shared URL
  useEffect(() => {
    let active = true;
    hydratedProjectRef.current = false;

    const load = async () => {
      const shareRaw = searchParams.get('share');
      if (shareRaw) {
        try {
          const decoded = JSON.parse(decodeURIComponent(escape(atob(shareRaw))));
          const created = await createProjectFromTemplate(
            userId,
            'track_hypercar',
            'Shared Build'
          );
          const merged = await saveProject({
            ...created,
            engine: decoded.engine ?? created.engine,
            vehicle: decoded.vehicle ?? created.vehicle,
            paint: decoded.paint ?? created.paint,
          });
          if (!active) return;
          activeRecordRef.current = merged;
          loadProjectSnapshot(merged);
          hydratedProjectRef.current = true;
          toast('Loaded shared build configuration', 'success');
          return;
        } catch {
          // Fall back to regular load
        }
      }

      const targetId = routeProjectId || 'default';
      let proj = await getProjectById(targetId);
      if (!proj) {
        const tpl =
          targetId === 'trackV8'
            ? 'hill_climb'
            : targetId === 'ecoInline4'
              ? 'blank'
              : 'track_hypercar';
        proj = await createProjectFromTemplate(userId, tpl, 'Forge Arc 300');
      }
      if (!active) return;
      activeRecordRef.current = proj;
      loadProjectSnapshot({
        id: proj.id,
        name: proj.name,
        engine: proj.engine,
        vehicle: proj.vehicle,
        paint: proj.paint,
      });
      hydratedProjectRef.current = true;
    };

    void load();
    return () => {
      active = false;
    };
  }, [routeProjectId, searchParams, userId, loadProjectSnapshot]);

  // Debounced autosave + WebGL thumbnail capture
  useEffect(() => {
    if (!hydratedProjectRef.current || !activeRecordRef.current) return;
    setProjectMeta({ saveStatus: 'saving' });

    const timer = setTimeout(async () => {
      const base = activeRecordRef.current;
      if (!base) return;
      let thumb = base.thumbnailDataUrl;
      try {
        if (canvasRef.current) {
          thumb = canvasRef.current.toDataURL('image/jpeg', 0.78);
        }
      } catch {
        // Ignore
      }
      const saved = await saveProject({
        ...base,
        engine,
        vehicle,
        paint,
        thumbnailDataUrl: thumb,
      });
      activeRecordRef.current = saved;
      setProjectMeta({ saveStatus: 'saved' });
    }, 650);

    return () => clearTimeout(timer);
  }, [engine, vehicle, paint, setProjectMeta]);

  useEffect(() => {
    const worker = new Worker(
      new URL('./simulation/simWorker.ts', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<LiveTelemetry>) => {
      setTelemetry(event.data);
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [setTelemetry]);

  useEffect(() => {
    const msg: WorkerInboundMessage = {
      type: 'config',
      mode,
      simRunning,
      throttle,
      manualRpm,
      dynoAutoSweep,
      engine,
      vehicle,
    };
    workerRef.current?.postMessage(msg);
  }, [mode, simRunning, throttle, manualRpm, dynoAutoSweep, engine, vehicle]);

  useEffect(() => {
    if (resetSimulationTrigger > 0) {
      workerRef.current?.postMessage({ type: 'reset' } satisfies WorkerInboundMessage);
    }
  }, [resetSimulationTrigger]);

  useEffect(() => {
    const active = audioEnabled && simRunning && (mode === 'dyno' || mode === 'windtunnel');
    if (active) {
      engineAudio.start();
    } else if (!audioEnabled) {
      engineAudio.stop();
    }
  }, [audioEnabled, simRunning, mode]);

  useEffect(() => {
    const unsub = useStudioStore.subscribe((state) => {
      const active =
        state.audioEnabled &&
        state.simRunning &&
        (state.mode === 'dyno' || state.mode === 'windtunnel');
      engineAudio.update(state.telemetry.rpm, state.throttle, state.engine, active);
    });
    return () => {
      unsub();
      engineAudio.stop();
    };
  }, []);

  return (
    <div
      data-theme={isSketch ? 'blueprint' : 'forged'}
      className="mf-noise flex h-screen w-screen flex-col overflow-hidden bg-[var(--mf-void)] text-[var(--mf-text)] select-none"
    >
      <TopNav
        sceneRef={sceneRef}
        captureRef={captureRef}
        onToggleMobileBuilder={() => {
          setMobileTelemetryOpen(false);
          setMobileBuilderOpen((v) => !v);
        }}
        onToggleMobileTelemetry={() => {
          setMobileBuilderOpen(false);
          setMobileTelemetryOpen((v) => !v);
        }}
      />

      {(!session || session.user.provider === 'demo') && (
        <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--mf-border)] bg-[var(--mf-bg-2)]/95 px-4 py-1.5 text-[11px] text-[var(--mf-text-muted)]">
          <span>
            <strong className="text-[var(--mf-text)]">Guest Mode:</strong> Work is saved in your browser (IndexedDB). Create an account to save across devices.
          </span>
          <div className="flex items-center gap-2">
            <Link to="/signup" className="font-semibold text-[#fb923c] hover:underline">
              Create account
            </Link>
            <span>·</span>
            <Link
              to={`/login?returnTo=${encodeURIComponent(`/studio/${routeProjectId ?? 'default'}`)}`}
              className="text-[var(--mf-plasma)] hover:underline"
            >
              Sign in
            </Link>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <BuilderSidebar
          mobileOpen={mobileBuilderOpen}
          onCloseMobile={() => setMobileBuilderOpen(false)}
        />

        {/* Left Dock Resize Handle */}
        {!leftPanelCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize builder dock"
            onMouseDown={() => {
              draggingDockRef.current = 'left';
            }}
            className="hidden lg:block w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--mf-plasma)]/50"
          />
        )}

        {/* Unobstructed Center 3D Viewport */}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          <Viewport3D
            onSceneReady={(scene) => {
              sceneRef.current = scene;
            }}
            onCanvasReady={(canvas) => {
              canvasRef.current = canvas;
            }}
            onCaptureReady={(handle) => {
              captureRef.current = handle;
            }}
          />

          <SketchViewportOverlay />

          {/* Legal Model Attribution & Generic Representation Badge */}
          {(vehicle.customModelUrl || vehicle.sourceLabel) && (
            <div
              className={`pointer-events-auto absolute left-3 z-20 flex flex-wrap items-center gap-2 rounded-full px-3 py-1 text-[10px] backdrop-blur-md ${
                isSketch
                  ? 'bottom-3 border border-[#c5beb6] bg-[#efeae5]/90 text-[#3c3834]'
                  : 'bottom-3 border border-[var(--mf-border)] bg-[#141312]/85 text-[#d4cfc9]'
              }`}
            >
              {vehicle.customModelUrl ? (
                vehicle.customModelOrigin === 'sketchfab' ? (
                  <>
                    <span className="font-semibold">Models provided by Sketchfab</span>
                    <span>·</span>
                    <a
                      href={vehicle.customModelPageUrl || 'https://sketchfab.com'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 underline hover:opacity-80"
                    >
                      {vehicle.customModelTitle || '3D Model'}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    <span>by</span>
                    <a
                      href={vehicle.customModelAuthorUrl || 'https://sketchfab.com'}
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:opacity-80"
                    >
                      {vehicle.customModelAuthor || 'Author'}
                    </a>
                    <span>·</span>
                    <a
                      href={vehicle.customModelLicenseUrl || 'https://creativecommons.org/licenses/'}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded bg-black/15 px-1.5 py-0.5 font-mono"
                    >
                      {vehicle.customModelLicense || 'CC'}
                    </a>
                  </>
                ) : (
                  <span>
                    {vehicle.customModelTitle || vehicle.sourceLabel || 'Loaded 3D Asset'}
                    {vehicle.customModelAuthor ? ` · ${vehicle.customModelAuthor}` : ''}
                    {vehicle.customModelLicense ? ` (${vehicle.customModelLicense})` : ''}
                  </span>
                )
              ) : (
                <>
                  <span>
                    Generic representation — dimensions from {vehicle.sourceLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRealModelModalOpen(true)}
                    className="rounded-full bg-[#ffc7a8] px-2 py-0.5 font-semibold text-[#141312] hover:brightness-105 cursor-pointer"
                  >
                    Match Real 3D Car
                  </button>
                </>
              )}
            </div>
          )}

          {/* Viewport Status + Dock Restore Pills (non-sketch modes; sketch uses editorial top-left) */}
          <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-2">
            {leftPanelCollapsed && (
              <button
                type="button"
                onClick={() => setShellState({ leftPanelCollapsed: false })}
                aria-label="Expand builder dock"
                className="mf-glass pointer-events-auto hidden lg:flex items-center gap-1 rounded-[var(--mf-radius-sm)] px-2 py-1 text-[11px] font-medium text-[var(--mf-text)] cursor-pointer"
              >
                <PanelLeftOpen className="h-3.5 w-3.5" />
                <span>Inspector</span>
              </button>
            )}
            {!isSketch && (
              <Badge
                tone={
                  mode === 'dyno'
                    ? 'ember'
                    : mode === 'windtunnel'
                      ? 'plasma'
                      : 'neutral'
                }
              >
                {mode === 'paint'
                  ? 'Livery Studio'
                  : mode === 'dyno'
                    ? 'Power Unit Dyno'
                    : showCfdHeatmap
                      ? 'CFD Surface Pressure'
                      : 'Wind Tunnel'}
              </Badge>
            )}
          </div>

          {!isSketch && (
            <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-2">
              {rightPanelCollapsed && (
                <button
                  type="button"
                  onClick={() => setShellState({ rightPanelCollapsed: false })}
                  aria-label="Expand telemetry dock"
                  className="mf-glass pointer-events-auto flex items-center gap-1 rounded-[var(--mf-radius-sm)] px-2 py-1 text-[11px] font-medium text-[var(--mf-text)] cursor-pointer"
                >
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Telemetry</span>
                </button>
              )}

              {mode === 'windtunnel' && showCfdHeatmap && (
                <Card padding="sm" className="hidden sm:block">
                  <div className="mb-1 text-[11px] font-semibold text-[var(--mf-text)]">
                    Surface Pressure (Cp)
                  </div>
                  <div className="h-2 w-48 rounded-full bg-gradient-to-r from-[#2563eb] via-[#cbd5e1] to-[#f97316]" />
                  <div className="mt-1 flex justify-between gap-3 font-mono text-[10px] text-[var(--mf-text-muted)]">
                    <span>Suction (-Cp)</span>
                    <span>Stagnation (+Cp)</span>
                  </div>
                </Card>
              )}
            </div>
          )}
        </main>

        {/* Right Dock Resize Handle */}
        {!isSketch && !rightPanelCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize telemetry dock"
            onMouseDown={() => {
              draggingDockRef.current = 'right';
            }}
            className="hidden lg:block w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--mf-plasma)]/50"
          />
        )}

        {/* Desktop Telemetry Dock (Collapsible & Resizable) */}
        {!isSketch && !rightPanelCollapsed && (
          <aside
            style={{ width: rightPanelWidth }}
            className="mf-glass-subtle hidden h-full shrink-0 flex-col overflow-hidden border-y-0 border-r-0 lg:flex"
          >
            <div className="flex items-center justify-between border-b border-[var(--mf-border)] px-3.5 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mf-text-subtle)]">
                Telemetry
              </span>
              <button
                type="button"
                onClick={() => setShellState({ rightPanelCollapsed: true })}
                aria-label="Collapse telemetry dock"
                className="rounded p-1 text-[var(--mf-text-muted)] hover:bg-[var(--mf-bg-3)] hover:text-[var(--mf-text)] cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              <MultiChannelTrace />
              <AeroBalanceWidget />
            </div>
          </aside>
        )}

        {/* Mobile Telemetry Drawer */}
        {!isSketch && mobileTelemetryOpen && (
          <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
            <div
              onClick={() => setMobileTelemetryOpen(false)}
              className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            />
            <aside className="mf-glass relative z-10 flex h-full w-[min(88vw,320px)] flex-col gap-2.5 overflow-y-auto p-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-semibold uppercase tracking-wider">
                  Telemetry
                </span>
                <button
                  type="button"
                  onClick={() => setMobileTelemetryOpen(false)}
                  aria-label="Close telemetry drawer"
                  className="rounded p-1 text-[var(--mf-text-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <MultiChannelTrace />
              <AeroBalanceWidget />
            </aside>
          </div>
        )}
      </div>

      {!isSketch && <TelemetryBar />}

      {/* Phase 4 Overlays */}
      <CommandPalette sceneRef={sceneRef} />
      <ShortcutsModal />
      <CompareModal />
      <GuidedTour />
      <RealModelMatchModal
        open={realModelModalOpen}
        onClose={() => setRealModelModalOpen(false)}
      />
    </div>
  );
}

export default App;
