import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Command,
  Download,
  Eye,
  FileCode2,
  FileText,
  Flame,
  GitCompare,
  HelpCircle,
  Image as ImageIcon,
  Paintbrush,
  PencilRuler,
  Redo2,
  Share2,
  SlidersHorizontal,
  Thermometer,
  Undo2,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND, MechDMark } from '../../brand';
import type * as THREE from 'three';
import { computeAeroMetrics } from '../../simulation/aeroSolver';
import { computeDisplacementCc, computeEnginePerformance } from '../../simulation/engineMath';
import { computeAssemblyMassBreakdown } from '../sketch/explodedCatalog';
import {
  exportSceneToGltf,
  exportSceneToStl,
  exportSketchPdfSheet,
  exportSketchToSvg,
  exportViewportPng4k,
  type ViewportCaptureHandle,
} from '../../lib/exporters';
import { useAuthStore } from '../../store/useAuthStore';
import {
  type StudioMode,
  type ViewSubject,
  useStudioStore,
} from '../../store/useStudioStore';
import { Badge, Button, IconButton, Kbd, SegmentedControl, toast } from '../ui';

const MODE_OPTIONS: { id: StudioMode; label: string; icon: typeof PencilRuler }[] = [
  { id: 'sketch', label: 'Sketch', icon: PencilRuler },
  { id: 'paint', label: 'Paint', icon: Paintbrush },
  { id: 'dyno', label: 'Dyno', icon: Flame },
  { id: 'windtunnel', label: 'Aero', icon: Wind },
];

export function TopNav({
  sceneRef,
  captureRef,
  onToggleMobileBuilder,
  onToggleMobileTelemetry,
}: {
  sceneRef: React.RefObject<THREE.Scene | null>;
  captureRef?: React.RefObject<ViewportCaptureHandle | null>;
  onToggleMobileBuilder: () => void;
  onToggleMobileTelemetry: () => void;
}) {
  const mode = useStudioStore((s) => s.mode);
  const subject = useStudioStore((s) => s.subject);
  const showXray = useStudioStore((s) => s.showXray);
  const showCfdHeatmap = useStudioStore((s) => s.showCfdHeatmap);
  const audioEnabled = useStudioStore((s) => s.audioEnabled);
  const projectName = useStudioStore((s) => s.projectName);
  const saveStatus = useStudioStore((s) => s.saveStatus);
  const canUndo = useStudioStore((s) => s.past.length > 0);
  const canRedo = useStudioStore((s) => s.future.length > 0);
  const engine = useStudioStore((s) => s.engine);
  const vehicle = useStudioStore((s) => s.vehicle);
  const paint = useStudioStore((s) => s.paint);

  const setMode = useStudioStore((s) => s.setMode);
  const setSubject = useStudioStore((s) => s.setSubject);
  const setShowXray = useStudioStore((s) => s.setShowXray);
  const setShowCfdHeatmap = useStudioStore((s) => s.setShowCfdHeatmap);
  const setAudioEnabled = useStudioStore((s) => s.setAudioEnabled);
  const setShellState = useStudioStore((s) => s.setShellState);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const user = useAuthStore((s) => s.session?.user);
  const [exportOpen, setExportOpen] = useState(false);
  const exportWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (exportWrapRef.current && !exportWrapRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [exportOpen]);

  const handleShare = async () => {
    try {
      const payload = btoa(
        unescape(encodeURIComponent(JSON.stringify({ engine, vehicle, paint })))
      );
      const url = `${window.location.origin}/studio/shared?share=${payload}`;
      await navigator.clipboard?.writeText(url);
      toast('Shareable build link copied to clipboard', 'success');
    } catch {
      toast('Generated share link for current build', 'info');
    }
  };

  return (
    <header className="mf-glass-subtle z-30 flex shrink-0 items-center justify-between gap-2 border-x-0 border-t-0 px-3 py-1.5">
      {/* Left: Garage Link, Project Name, Undo/Redo */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="lg:hidden">
          <IconButton label="Open builder controls" onClick={onToggleMobileBuilder}>
            <SlidersHorizontal className="h-4 w-4" />
          </IconButton>
        </div>

        <Link
          to="/app"
          title={`${BRAND.name} Workspace`}
          className="flex items-center gap-2 shrink-0 hover:brightness-110"
        >
          <MechDMark size={30} />
          <span className="hidden xl:inline font-display text-sm font-bold tracking-tight text-[var(--mf-text)]">
            {BRAND.name}
          </span>
        </Link>

        <div className="hidden min-w-0 sm:flex items-center gap-2">
          <span className="max-w-[140px] truncate font-display text-sm font-semibold tracking-tight text-[var(--mf-text)]">
            {projectName}
          </span>
          <Badge tone={saveStatus === 'saving' ? 'warning' : 'success'} dot>
            <span className="text-[10px]">
              {saveStatus === 'saving' ? 'Saving…' : 'Saved'}
            </span>
          </Badge>
        </div>

        <div className="hidden md:flex items-center gap-1 pl-1">
          <IconButton
            label="Undo (Cmd/Ctrl+Z)"
            size="sm"
            disabled={!canUndo}
            onClick={undo}
            className="disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton
            label="Redo (Shift+Cmd/Ctrl+Z)"
            size="sm"
            disabled={!canRedo}
            onClick={redo}
            className="disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>

      {/* Center: Mode Switcher Pill */}
      <div className="min-w-0">
        <SegmentedControl
          layoutId="studio-mode-pill"
          size="sm"
          accent={mode === 'dyno' ? 'ember' : mode === 'windtunnel' ? 'plasma' : 'neutral'}
          options={MODE_OPTIONS.map((m) => {
            const Icon = m.icon;
            return {
              id: m.id,
              label: m.label,
              icon: <Icon className="hidden sm:block h-3.5 w-3.5" />,
            };
          })}
          value={mode}
          onChange={setMode}
        />
      </div>

      {/* Right: Subject, Context Tools, Command Palette, Compare, Export, Share, Avatar */}
      <div className="flex shrink-0 items-center gap-1.5">
        {(mode === 'sketch' || mode === 'paint') && (
          <div className="hidden md:block">
            <SegmentedControl
              layoutId="subject-pill"
              size="sm"
              options={(['combined', 'engine', 'vehicle'] as ViewSubject[]).map((sub) => ({
                id: sub,
                label: sub === 'combined' ? 'Hybrid' : sub === 'engine' ? 'Engine' : 'Body',
              }))}
              value={subject}
              onChange={setSubject}
            />
          </div>
        )}

        {subject === 'combined' && mode === 'paint' && (
          <div className="hidden sm:inline-flex">
            <IconButton
              label={showXray ? 'Disable cutaway X-Ray' : 'Enable cutaway X-Ray'}
              active={showXray}
              accent="plasma"
              onClick={() => setShowXray(!showXray)}
            >
              <Eye className="h-4 w-4" />
            </IconButton>
          </div>
        )}

        {mode === 'windtunnel' && (
          <div className="hidden sm:inline-flex">
            <IconButton
              label="Toggle CFD Surface Pressure Cp"
              active={showCfdHeatmap}
              accent="ember"
              onClick={() => setShowCfdHeatmap(!showCfdHeatmap)}
            >
              <Thermometer className="h-4 w-4" />
            </IconButton>
          </div>
        )}

        {(mode === 'dyno' || mode === 'windtunnel') && (
          <div className="hidden sm:inline-flex">
            <IconButton
              label={audioEnabled ? 'Mute engine synthesizer' : 'Enable engine synthesizer'}
              active={audioEnabled}
              accent="ember"
              onClick={() => setAudioEnabled(!audioEnabled)}
            >
              {audioEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </IconButton>
          </div>
        )}

        <div className="hidden sm:inline-flex">
          <IconButton
            label="Compare A/B Builds"
            onClick={() => setShellState({ compareOpen: true })}
          >
            <GitCompare className="h-4 w-4" />
          </IconButton>
        </div>

        <button
          type="button"
          onClick={() => setShellState({ commandPaletteOpen: true })}
          className="hidden md:inline-flex h-8 items-center gap-1.5 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)] px-2 text-xs text-[var(--mf-text-muted)] hover:border-[var(--mf-border-strong)] hover:text-[var(--mf-text)] cursor-pointer"
          aria-label="Open Command Palette"
        >
          <Command className="h-3 w-3" />
          <Kbd>⌘K</Kbd>
        </button>

        {/* Export Dropdown */}
        <div ref={exportWrapRef} className="relative hidden sm:block">
          <Button
            variant="plasma"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() => setExportOpen((o) => !o)}
          >
            Export
          </Button>
          {exportOpen && (
            <div className="mf-glass absolute top-full right-0 z-50 mt-1.5 w-56 rounded-[var(--mf-radius-md)] p-1.5 text-xs">
              {captureRef?.current && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      const handle = captureRef.current;
                      if (!handle) return;
                      const perf = computeEnginePerformance(engine);
                      const aero = computeAeroMetrics(vehicle, engine.redlineRpm);
                      const isEng = subject === 'engine';
                      const bd = computeAssemblyMassBreakdown(isEng, engine, vehicle);
                      const hM = 0.9 + vehicle.cabinRake * 0.18 + vehicle.rideHeightMm * 0.001;
                      exportSketchToSvg(handle, {
                        projectName,
                        assemblyTitle: isEng
                          ? `${engine.layout.toUpperCase()} Power Unit`
                          : 'FORGE ARC · Exploded',
                        subtitle: isEng
                          ? `${(computeDisplacementCc(engine) / 1000).toFixed(2)} L · ${engine.boreMm}x${engine.strokeMm} mm`
                          : `${Math.round(perf.peakPowerHp)} HP · WB 3.20 m · Carbon Monocoque`,
                        dimsLine: `WB 3.20 m | Track 1.95 m | H ${hM.toFixed(2)} m | Wing 1.90 m`,
                        puLine: `PU ${(computeDisplacementCc(engine) / 1000).toFixed(2)}L ${engine.layout.toUpperCase()} (${engine.boreMm}x${engine.strokeMm}mm) ${Math.round(perf.peakPowerHp)}HP`,
                        aeroLine: `Aero Cd ${aero.cd.toFixed(3)} | Af ${aero.frontalAreaM2.toFixed(2)}m2 | L/D ${aero.ldRatio.toFixed(2)}`,
                        totalMassKg: bd.totalMassKg,
                        parts: bd.items,
                      });
                      toast('Exported true vector SVG drawing', 'success');
                    }}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--mf-bg-3)] cursor-pointer"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-[#D94432]" />
                    <span>Export SVG (Vector Lines)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      if (captureRef.current) {
                        exportViewportPng4k(captureRef.current, { transparent: false });
                        toast('Exported 4K PNG (Paper)', 'success');
                      }
                    }}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--mf-bg-3)] cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[var(--mf-text)]" />
                    <span>Export PNG 4K (Paper)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      if (captureRef.current) {
                        exportViewportPng4k(captureRef.current, { transparent: true });
                        toast('Exported 4K PNG (Transparent)', 'success');
                      }
                    }}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--mf-bg-3)] cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[var(--mf-text-muted)]" />
                    <span>Export PNG 4K (Alpha)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      const handle = captureRef.current;
                      if (!handle) return;
                      const perf = computeEnginePerformance(engine);
                      const aero = computeAeroMetrics(vehicle, engine.redlineRpm);
                      const isEng = subject === 'engine';
                      const bd = computeAssemblyMassBreakdown(isEng, engine, vehicle);
                      const hM = 0.9 + vehicle.cabinRake * 0.18 + vehicle.rideHeightMm * 0.001;
                      exportSketchPdfSheet(handle, {
                        projectName,
                        assemblyTitle: isEng
                          ? `${engine.layout.toUpperCase()} Power Unit`
                          : 'FORGE ARC · Exploded',
                        subtitle: `${projectName} · Technical Specification & Mass Breakdown`,
                        dimsLine: `WB 3.20 m | Track 1.95 m | H ${hM.toFixed(2)} m | Wing 1.90 m`,
                        puLine: `PU ${(computeDisplacementCc(engine) / 1000).toFixed(2)}L ${engine.layout.toUpperCase()} (${engine.boreMm}x${engine.strokeMm}mm) ${Math.round(perf.peakPowerHp)}HP`,
                        aeroLine: `Aero Cd ${aero.cd.toFixed(3)} | Af ${aero.frontalAreaM2.toFixed(2)}m2 | L/D ${aero.ldRatio.toFixed(2)}`,
                        totalMassKg: bd.totalMassKg,
                        parts: bd.items,
                      });
                      toast('Exported PDF engineering spec sheet', 'success');
                    }}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--mf-bg-3)] cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#D94432]" />
                    <span>Export PDF Spec Sheet</span>
                  </button>
                  <div className="my-1 border-t border-[var(--mf-border)]" />
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  if (sceneRef.current) {
                    exportSceneToStl(sceneRef.current);
                    toast('Exported STL mesh', 'success');
                  }
                }}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--mf-bg-3)] cursor-pointer"
              >
                <Box className="h-3.5 w-3.5 text-[var(--mf-plasma)]" />
                <span>Export STL (3D Print)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  if (sceneRef.current) {
                    exportSceneToGltf(sceneRef.current);
                    toast('Exported GLB model', 'success');
                  }
                }}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--mf-bg-3)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#fb923c]" />
                <span>Export GLB (3D Scene)</span>
              </button>
            </div>
          )}
        </div>

        <div className="hidden md:inline-flex">
          <IconButton label="Share build link" onClick={handleShare}>
            <Share2 className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="hidden lg:inline-flex">
          <IconButton
            label="Keyboard shortcuts (?)"
            onClick={() => setShellState({ shortcutsOpen: true })}
          >
            <HelpCircle className="h-4 w-4" />
          </IconButton>
        </div>

        {user && (
          <Link
            to="/dashboard"
            title={`${user.name} (${user.role})`}
            className="hidden sm:flex h-7 w-7 items-center justify-center rounded-full border border-[var(--mf-border-strong)] bg-[var(--mf-bg-3)] text-[11px] font-semibold text-[var(--mf-text)]"
          >
            {user.name.slice(0, 1).toUpperCase()}
          </Link>
        )}

        {mode !== 'sketch' && (
          <div className="lg:hidden">
            <IconButton label="Open telemetry dock" onClick={onToggleMobileTelemetry}>
              <Activity className="h-4 w-4" />
            </IconButton>
          </div>
        )}
      </div>
    </header>
  );
}
