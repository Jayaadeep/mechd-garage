import { useState } from 'react';
import {
  Activity,
  Box,
  Command,
  Download,
  Eye,
  Flame,
  GitCompare,
  HelpCircle,
  LayoutGrid,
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
import type * as THREE from 'three';
import { exportSceneToGltf, exportSceneToStl } from '../../lib/exporters';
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
  onToggleMobileBuilder,
  onToggleMobileTelemetry,
}: {
  sceneRef: React.RefObject<THREE.Scene | null>;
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
          to="/dashboard"
          title="Back to Garage Dashboard"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--mf-radius-md)] border border-[#f97316]/40 bg-gradient-to-br from-[#f97316]/25 to-[#38bdf8]/15 hover:brightness-110"
        >
          <LayoutGrid className="h-4 w-4 text-[#fb923c]" />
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
          <div className="hidden xl:block">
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
        <div className="relative hidden sm:block">
          <Button
            variant="plasma"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() => setExportOpen((o) => !o)}
          >
            Export
          </Button>
          {exportOpen && (
            <div className="mf-glass absolute top-full right-0 z-50 mt-1.5 w-44 rounded-[var(--mf-radius-md)] p-1.5 text-xs">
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

        <div className="lg:hidden">
          <IconButton label="Open telemetry dock" onClick={onToggleMobileTelemetry}>
            <Activity className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
