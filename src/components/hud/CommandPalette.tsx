import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Camera,
  Download,
  Flame,
  GitCompare,
  HelpCircle,
  Paintbrush,
  PanelLeft,
  PanelRight,
  PencilRuler,
  Redo2,
  Search,
  Sparkles,
  Thermometer,
  Undo2,
  Volume2,
  Wind,
} from 'lucide-react';
import type * as THREE from 'three';
import { exportSceneToGltf, exportSceneToStl } from '../../lib/exporters';
import { useStudioStore } from '../../store/useStudioStore';
import { Kbd, Modal, toast } from '../ui';

interface CommandAction {
  id: string;
  group: string;
  label: string;
  shortcut?: string;
  icon: typeof PencilRuler;
  run: () => void;
}

export function CommandPalette({
  sceneRef,
}: {
  sceneRef: React.RefObject<THREE.Scene | null>;
}) {
  const open = useStudioStore((s) => s.commandPaletteOpen);
  const leftCollapsed = useStudioStore((s) => s.leftPanelCollapsed);
  const rightCollapsed = useStudioStore((s) => s.rightPanelCollapsed);
  const showCfdHeatmap = useStudioStore((s) => s.showCfdHeatmap);
  const audioEnabled = useStudioStore((s) => s.audioEnabled);

  const setShellState = useStudioStore((s) => s.setShellState);
  const setMode = useStudioStore((s) => s.setMode);
  const setCameraPreset = useStudioStore((s) => s.setCameraPreset);
  const applyPreset = useStudioStore((s) => s.applyPreset);
  const setShowCfdHeatmap = useStudioStore((s) => s.setShowCfdHeatmap);
  const setAudioEnabled = useStudioStore((s) => s.setAudioEnabled);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const actions = useMemo<CommandAction[]>(
    () => [
      { id: 'm-sketch', group: 'Mode', label: 'Switch to Sketch CAD', shortcut: '1', icon: PencilRuler, run: () => setMode('sketch') },
      { id: 'm-paint', group: 'Mode', label: 'Switch to Paint & Livery', shortcut: '2', icon: Paintbrush, run: () => setMode('paint') },
      { id: 'm-dyno', group: 'Mode', label: 'Switch to PU Dyno', shortcut: '3', icon: Flame, run: () => setMode('dyno') },
      { id: 'm-aero', group: 'Mode', label: 'Switch to Aero 300 Sim', shortcut: '4', icon: Wind, run: () => setMode('windtunnel') },

      { id: 'c-iso', group: 'Camera', label: 'Camera: Isometric View', icon: Camera, run: () => setCameraPreset('iso') },
      { id: 'c-side', group: 'Camera', label: 'Camera: Side Elevation', icon: Camera, run: () => setCameraPreset('side') },
      { id: 'c-front', group: 'Camera', label: 'Camera: Front Aero Profile', icon: Camera, run: () => setCameraPreset('front') },
      { id: 'c-top', group: 'Camera', label: 'Camera: Top Planform', icon: Camera, run: () => setCameraPreset('top') },

      { id: 'v-left', group: 'Workspace', label: leftCollapsed ? 'Show Builder Dock' : 'Collapse Builder Dock', shortcut: '[', icon: PanelLeft, run: () => setShellState({ leftPanelCollapsed: !leftCollapsed }) },
      { id: 'v-right', group: 'Workspace', label: rightCollapsed ? 'Show Telemetry Dock' : 'Collapse Telemetry Dock', shortcut: ']', icon: PanelRight, run: () => setShellState({ rightPanelCollapsed: !rightCollapsed }) },
      { id: 'v-compare', group: 'Workspace', label: 'Compare A/B Builds', icon: GitCompare, run: () => setShellState({ compareOpen: true }) },
      { id: 'v-cfd', group: 'Workspace', label: showCfdHeatmap ? 'Disable CFD Cp Heatmap' : 'Enable CFD Cp Heatmap', icon: Thermometer, run: () => setShowCfdHeatmap(!showCfdHeatmap) },
      { id: 'v-audio', group: 'Workspace', label: audioEnabled ? 'Mute Engine Audio Synth' : 'Enable Engine Audio Synth', icon: Volume2, run: () => setAudioEnabled(!audioEnabled) },
      { id: 'v-tour', group: 'Workspace', label: 'Start Guided Studio Tour', icon: Sparkles, run: () => setShellState({ tourOpen: true }) },
      { id: 'v-keys', group: 'Workspace', label: 'Show Keyboard Shortcuts', shortcut: '?', icon: HelpCircle, run: () => setShellState({ shortcutsOpen: true }) },

      { id: 'h-undo', group: 'History', label: 'Undo Parameter Change', shortcut: '⌘Z', icon: Undo2, run: undo },
      { id: 'h-redo', group: 'History', label: 'Redo Parameter Change', shortcut: '⇧⌘Z', icon: Redo2, run: redo },

      { id: 'p-aero', group: 'Presets', label: 'Load Preset: 300 km/h Aero Concept', icon: Sparkles, run: () => { applyPreset('aero300'); toast('Loaded 300 km/h Aero preset', 'info'); } },
      { id: 'p-track', group: 'Presets', label: 'Load Preset: High-Downforce Track V8', icon: Sparkles, run: () => { applyPreset('trackV8'); toast('Loaded Track V8 preset', 'info'); } },
      { id: 'p-eco', group: 'Presets', label: 'Load Preset: Eco Turbo I4', icon: Sparkles, run: () => { applyPreset('ecoInline4'); toast('Loaded Eco I4 preset', 'info'); } },

      { id: 'e-stl', group: 'Export', label: 'Export 3D Printable STL', icon: Box, run: () => { if (sceneRef.current) { exportSceneToStl(sceneRef.current); toast('Exported STL mesh', 'success'); } } },
      { id: 'e-glb', group: 'Export', label: 'Export GLB 3D Model', icon: Download, run: () => { if (sceneRef.current) { exportSceneToGltf(sceneRef.current); toast('Exported GLB model', 'success'); } } },
    ],
    [
      leftCollapsed,
      rightCollapsed,
      showCfdHeatmap,
      audioEnabled,
      setMode,
      setCameraPreset,
      setShellState,
      setShowCfdHeatmap,
      setAudioEnabled,
      undo,
      redo,
      applyPreset,
      sceneRef,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  const close = () => {
    setQuery('');
    setShellState({ commandPaletteOpen: false });
  };

  const execute = (act: CommandAction | undefined) => {
    if (!act) return;
    close();
    act.run();
  };

  return (
    <Modal open={open} onClose={close} maxWidth="max-w-lg">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--mf-text-subtle)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                execute(filtered[selectedIndex]);
              }
            }}
            placeholder="Type a command or search modes, presets, exports…"
            aria-label="Command palette search"
            className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] pr-12 pl-9 text-sm text-[var(--mf-text)] placeholder:text-[var(--mf-text-subtle)]"
          />
          <div className="absolute top-1/2 right-2.5 -translate-y-1/2">
            <Kbd>ESC</Kbd>
          </div>
        </div>

        <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--mf-text-muted)]">
              No matching commands.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => execute(item)}
                  className={`flex w-full items-center justify-between rounded-[var(--mf-radius-sm)] px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--mf-bg-3)] text-[var(--mf-text)]'
                      : 'text-[var(--mf-text-muted)] hover:bg-[var(--mf-bg-2)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-[var(--mf-plasma)]" />
                    <span className="font-medium text-[var(--mf-text)]">{item.label}</span>
                    <span className="text-[10px] text-[var(--mf-text-subtle)]">
                      {item.group}
                    </span>
                  </div>
                  {item.shortcut && <Kbd>{item.shortcut}</Kbd>}
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
