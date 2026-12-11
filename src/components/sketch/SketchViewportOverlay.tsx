import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  GitBranch,
  Pause,
  Play,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { computeAeroMetrics } from '../../simulation/aeroSolver';
import { computeEnginePerformance } from '../../simulation/engineMath';
import { useStudioStore } from '../../store/useStudioStore';
import {
  CAR_LABEL_ORDER,
  computeAssemblyMassBreakdown,
  ENGINE_LABEL_ORDER,
} from './explodedCatalog';
import { type ProjectedAnchor, subscribeProjectedAnchors } from './sketchLabelChannel';

interface LabelRect {
  id: string;
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
  baseAlpha: number;
  visible: boolean;
}

export function SketchViewportOverlay() {
  const mode = useStudioStore((s) => s.mode);
  const subject = useStudioStore((s) => s.subject);
  const engine = useStudioStore((s) => s.engine);
  const vehicle = useStudioStore((s) => s.vehicle);
  const projectName = useStudioStore((s) => s.projectName);
  const showDimensions = useStudioStore((s) => s.showDimensions);
  const showHiddenLines = useStudioStore((s) => s.showHiddenLines);
  const explodeProgress = useStudioStore((s) => s.explodeProgress);
  const explodePlaying = useStudioStore((s) => s.explodePlaying);
  const explodeSpeed = useStudioStore((s) => s.explodeSpeed);
  const sketchAutoOrbit = useStudioStore((s) => s.sketchAutoOrbit);
  const sketchCenterlines = useStudioStore((s) => s.sketchCenterlines);
  const sketchLeaders = useStudioStore((s) => s.sketchLeaders);
  const sketchFocusedPart = useStudioStore((s) => s.sketchFocusedPart);
  const sketchHoveredPart = useStudioStore((s) => s.sketchHoveredPart);
  const customPartNames = useStudioStore((s) => s.customPartNames);
  const leftPanelCollapsed = useStudioStore((s) => s.leftPanelCollapsed);

  const setShowHiddenLines = useStudioStore((s) => s.setShowHiddenLines);
  const setSubject = useStudioStore((s) => s.setSubject);
  const setSketchState = useStudioStore((s) => s.setSketchState);
  const stepExplode = useStudioStore((s) => s.stepExplode);
  const triggerSketchReveal = useStudioStore((s) => s.triggerSketchReveal);
  const renameCustomPart = useStudioStore((s) => s.renameCustomPart);

  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const rulerRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);

  const labelDomRefs = useRef(new Map<string, HTMLButtonElement>());
  const leaderDomRefs = useRef(new Map<string, SVGPolylineElement>());
  const anchorDotRefs = useRef(new Map<string, SVGCircleElement>());

  const isEngineOnly = subject === 'engine';
  const perf = useMemo(() => computeEnginePerformance(engine), [engine]);
  const aero = useMemo(
    () => computeAeroMetrics(vehicle, engine.redlineRpm),
    [vehicle, engine.redlineRpm]
  );

  const breakdown = useMemo(
    () => computeAssemblyMassBreakdown(isEngineOnly, engine, vehicle),
    [isEngineOnly, engine, vehicle]
  );

  const activeLabelIds = useMemo(() => {
    const order = isEngineOnly ? ENGINE_LABEL_ORDER : CAR_LABEL_ORDER;
    const itemMap = new Map(breakdown.items.map((it) => [it.id, it]));
    return order
      .map((id) => itemMap.get(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [isEngineOnly, breakdown.items]);

  // Keyboard shortcuts for Explode Scrubber: Space = play/pause, Arrows = step, Esc = clear focus
  useEffect(() => {
    if (mode !== 'sketch') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        const st = useStudioStore.getState();
        if (!st.explodePlaying && st.explodeProgress >= 0.995) {
          st.setSketchState({ explodeProgress: 0, explodePlaying: true });
        } else {
          st.setSketchState({ explodePlaying: !st.explodePlaying });
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepExplode(e.shiftKey ? 0.01 : 0.05);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepExplode(e.shiftKey ? -0.01 : -0.05);
      } else if (e.key === 'Escape') {
        setSketchState({ sketchFocusedPart: null });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, stepExplode, setSketchState]);

  // Pointer scrubbing on ruler
  useEffect(() => {
    const updateFromClientX = (clientX: number) => {
      const el = rulerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
      setSketchState({ explodeProgress: ratio, explodePlaying: false });
    };
    const onMove = (e: PointerEvent) => {
      if (!scrubbingRef.current) return;
      updateFromClientX(e.clientX);
    };
    const onUp = () => {
      scrubbingRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [setSketchState]);

  // Subscribe to 60fps projected 3D centroids and solve lightweight collision avoidance directly on DOM nodes
  useEffect(() => {
    if (mode !== 'sketch') return;
    const unsub = subscribeProjectedAnchors((anchors: ProjectedAnchor[], w: number, h: number) => {
      const st = useStudioStore.getState();
      const focused = st.sketchFocusedPart;
      const showLead = st.sketchLeaders;
      const showLabelsDesktop = w >= 768;
      const refDist = isEngineOnly ? 3.0 : 9.4;

      const anchorById = new Map(anchors.map((a) => [a.id, a]));
      const rects: LabelRect[] = [];

      for (const item of activeLabelIds) {
        const a = anchorById.get(item.id);
        const el = labelDomRefs.current.get(item.id);
        const chipW = el?.offsetWidth ? el.offsetWidth : 156;
        const chipH = el?.offsetHeight ? el.offsetHeight : 26;
        const hiddenWhenAssembled = st.explodeProgress <= 0.04 && st.sketchFocusedPart !== item.id;
        if (!a || !a.visible || !showLabelsDesktop || hiddenWhenAssembled) {
          rects.push({
            id: item.id,
            anchorX: 0,
            anchorY: 0,
            x: -500,
            y: -500,
            w: chipW,
            h: chipH,
            scale: 1,
            baseAlpha: 0,
            visible: false,
          });
          continue;
        }
        const scale = Math.min(1.04, Math.max(0.76, 1.02 - (a.distance - refDist) * 0.045));
        const depthAlpha = Math.min(1.0, Math.max(0.48, 1.0 - (a.distance - refDist) * 0.065));
        const dx = a.x - w * 0.45;
        const dy = a.y - h * 0.46;
        const len = Math.hypot(dx, dy) || 1;
        const nudge = 32 + st.explodeProgress * 18;

        rects.push({
          id: item.id,
          anchorX: a.x,
          anchorY: a.y,
          x: a.x + (dx / len) * nudge,
          y: a.y + (dy / len) * nudge,
          w: chipW * scale,
          h: chipH * scale,
          scale,
          baseAlpha: depthAlpha,
          visible: true,
        });
      }

      const visibleRects = rects.filter((r) => r.visible);
      const clampSafeZones = (r: LabelRect) => {
        r.x = Math.min(w - r.w - 18, Math.max(18, r.x));
        r.y = Math.min(h - r.h - 24, Math.max(20, r.y));
        // Exclude top-left editorial headline + assembly switcher
        if (r.x < 395 && r.y < 176) {
          r.y = 180;
        }
        // Exclude top-right SHEET A3 corner block
        if (r.x + r.w > w - 345 && r.y < 126) {
          r.y = 130;
        }
        // Exclude bottom-right unified Mass breakdown + Ruler Scrubber stack
        if (r.x + r.w > w - 356 && r.y + r.h > h - 308) {
          const pushLeftX = w - 362 - r.w;
          const pushUpY = h - 314 - r.h;
          if (Math.abs(r.x - pushLeftX) < Math.abs(r.y - pushUpY)) {
            r.x = Math.max(18, pushLeftX);
          } else {
            r.y = Math.max(132, pushUpY);
          }
        }
      };

      for (const r of visibleRects) {
        r.x -= r.w * 0.5;
        r.y -= r.h * 0.5;
        clampSafeZones(r);
      }

      // 8-pass separation pushing apart overlapping pills strictly along minimum penetration axis
      const padX = 10;
      const padY = 8;
      for (let pass = 0; pass < 8; pass++) {
        for (let i = 0; i < visibleRects.length; i++) {
          for (let j = i + 1; j < visibleRects.length; j++) {
            const A = visibleRects[i];
            const B = visibleRects[j];
            const axC = A.x + A.w * 0.5;
            const ayC = A.y + A.h * 0.5;
            const bxC = B.x + B.w * 0.5;
            const byC = B.y + B.h * 0.5;
            const reqX = (A.w + B.w) * 0.5 + padX;
            const reqY = (A.h + B.h) * 0.5 + padY;
            const overlapX = reqX - Math.abs(axC - bxC);
            const overlapY = reqY - Math.abs(ayC - byC);
            if (overlapX > 0 && overlapY > 0) {
              if (overlapY <= overlapX * 1.15) {
                const push = overlapY * 0.52;
                if (ayC <= byC) {
                  A.y -= push;
                  B.y += push;
                } else {
                  B.y -= push;
                  A.y += push;
                }
              } else {
                const push = overlapX * 0.52;
                if (axC <= bxC) {
                  A.x -= push;
                  B.x += push;
                } else {
                  B.x -= push;
                  A.x += push;
                }
              }
              clampSafeZones(A);
              clampSafeZones(B);
            }
          }
        }
      }

      for (const r of rects) {
        const el = labelDomRefs.current.get(r.id);
        const line = leaderDomRefs.current.get(r.id);
        const dot = anchorDotRefs.current.get(r.id);

        if (!r.visible) {
          if (el) el.style.opacity = '0';
          if (line) line.style.opacity = '0';
          if (dot) dot.style.opacity = '0';
          continue;
        }

        const alpha = focused ? (focused === r.id ? 1 : 0.15) : r.baseAlpha;
        const sc = focused === r.id ? Math.max(1.04, r.scale) : r.scale;

        if (el) {
          el.style.transform = `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
          el.style.opacity = alpha.toFixed(2);
        }

        if (line && dot) {
          const leadAlpha = showLead ? alpha * 0.52 : 0;
          const centerChipX = r.x + r.w * 0.5;
          const targetX = r.anchorX >= centerChipX ? r.x + r.w + 2 : r.x - 2;
          const targetY = r.y + r.h * 0.5;
          const dx = targetX - r.anchorX;
          const dy = targetY - r.anchorY;
          const diag = Math.min(Math.abs(dx) * 0.65, Math.abs(dy));
          const bendX = r.anchorX + Math.sign(dx || 1) * diag;
          const bendY = targetY;

          line.setAttribute(
            'points',
            `${r.anchorX.toFixed(1)},${r.anchorY.toFixed(1)} ${bendX.toFixed(1)},${bendY.toFixed(1)} ${targetX.toFixed(1)},${targetY.toFixed(1)}`
          );
          line.style.opacity = leadAlpha.toFixed(2);

          dot.setAttribute('cx', r.anchorX.toFixed(1));
          dot.setAttribute('cy', r.anchorY.toFixed(1));
          dot.style.opacity = showLead ? alpha.toFixed(2) : '0';
        }
      }
    });

    return unsub;
  }, [mode, isEngineOnly, activeLabelIds]);

  if (mode !== 'sketch') return null;

  const wbM = vehicle.wheelbaseM ?? 3.2;
  const trackM = vehicle.widthM ?? 1.95;
  const totalHeightM = vehicle.heightM ?? 0.90 + vehicle.cabinRake * 0.18 + vehicle.rideHeightMm * 0.001;
  const isCatalogRep = Boolean(vehicle.archetype && vehicle.archetype !== 'hypercar');
  const assemblyHeadline = isEngineOnly
    ? `${engine.layout === 'inline4' ? 'Inline-4' : engine.layout.toUpperCase()} Power Unit`
    : isCatalogRep
      ? projectName
      : subject === 'vehicle'
        ? 'FORGE ARC · Chassis'
        : 'FORGE ARC · Exploded';
  const assemblySubline = isEngineOnly
    ? `${perf.displacementL.toFixed(2)} L · ${engine.boreMm}×${engine.strokeMm} mm · Slider-crank & valvetrain assembly`
    : isCatalogRep
      ? `Generic representation — dimensions from ${vehicle.sourceLabel ?? 'Catalog'} · ${Math.round(perf.peakPowerHp)} HP · WB ${wbM.toFixed(2)} m`
      : `${Math.round(perf.peakPowerHp)} HP · WB 3.20 m · Split-blade carbon monocoque & pushrod aero`;

  const cycleSpeed = () => {
    const nextSpeed = explodeSpeed === 1 ? 2 : explodeSpeed === 2 ? 0.5 : 1;
    setSketchState({ explodeSpeed: nextSpeed });
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none">
      {/* Hairline 45° Chamfered SVG Leader Overlay */}
      <svg className="pointer-events-none absolute inset-0 hidden h-full w-full md:block">
        {activeLabelIds.map((item) => (
          <g key={`lead-${item.id}`}>
            <polyline
              ref={(el) => {
                if (el) leaderDomRefs.current.set(item.id, el);
                else leaderDomRefs.current.delete(item.id);
              }}
              fill="none"
              stroke="#2C2825"
              strokeWidth="1"
              style={{ opacity: 0 }}
            />
            <circle
              ref={(el) => {
                if (el) anchorDotRefs.current.set(item.id, el);
                else anchorDotRefs.current.delete(item.id);
              }}
              r="2.6"
              fill={item.color}
              stroke="#DFD9D4"
              strokeWidth="1"
              style={{ opacity: 0 }}
            />
          </g>
        ))}
      </svg>

      {/* Depth-Scaled & Collision-Avoided Borderless Floating Chips (Desktop) */}
      <div className="pointer-events-none absolute inset-0 hidden md:block">
        {activeLabelIds.map((item) => {
          const displayName = customPartNames[item.id] ?? item.chipLabel;
          const fullTitle = customPartNames[item.id] ?? item.label;
          const isFocused = sketchFocusedPart === item.id;
          const isHovered = sketchHoveredPart === item.id;
          return (
            <button
              key={`lbl-${item.id}`}
              ref={(el) => {
                if (el) labelDomRefs.current.set(item.id, el);
                else labelDomRefs.current.delete(item.id);
              }}
              type="button"
              onClick={() =>
                setSketchState({
                  sketchFocusedPart: isFocused ? null : item.id,
                })
              }
              onDoubleClick={() => {
                setEditingPartId(item.id);
                setEditDraft(fullTitle);
              }}
              onMouseEnter={() => setSketchState({ sketchHoveredPart: item.id })}
              onMouseLeave={() => {
                if (useStudioStore.getState().sketchHoveredPart === item.id) {
                  setSketchState({ sketchHoveredPart: null });
                }
              }}
              style={{ opacity: 0, transformOrigin: 'top left' }}
              className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 whitespace-nowrap rounded-[3px] px-1.5 py-0.5 text-left transition-colors cursor-pointer ${
                isFocused || isHovered
                  ? 'bg-[#ECE7E2] ring-1 ring-[#2C2825]/45'
                  : 'bg-[#DFD9D4]/92'
              }`}
              title={`${fullTitle} · ${item.material} (click to focus, double-click to rename)`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-[11px] font-semibold text-[#2C2825]">
                {displayName}
              </span>
              <span className="font-mono text-[10px] text-[#5C5650] tabular-nums">
                {item.keyValue}
              </span>
              {item.estimated && (
                <span className="text-[9px] font-medium text-[#827C75]">
                  est.
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Part Rename Popover */}
      {editingPartId && (
        <div className="pointer-events-auto absolute top-28 left-6 z-30 flex items-center gap-1.5 rounded-xl border border-[#4A4744]/30 bg-[#EFECE8] p-2 shadow-lg">
          <input
            type="text"
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && editDraft.trim()) {
                renameCustomPart(editingPartId, editDraft.trim());
                setEditingPartId(null);
              } else if (e.key === 'Escape') {
                setEditingPartId(null);
              }
            }}
            autoFocus
            className="w-40 rounded border border-[#4A4744]/25 bg-white/80 px-2 py-1 text-xs text-[#2A2826] outline-none"
            placeholder="Part label..."
          />
          <button
            type="button"
            onClick={() => {
              if (editDraft.trim()) renameCustomPart(editingPartId, editDraft.trim());
              setEditingPartId(null);
            }}
            className="rounded bg-[#2A2826] px-2.5 py-1 text-[11px] font-medium text-[#E2DEDA] cursor-pointer"
          >
            Save
          </button>
        </div>
      )}

      {/* Top-Left Editorial Headline & Calm 1-Line Subhead */}
      <div
        className={`pointer-events-none absolute left-5 max-w-[360px] space-y-1 sm:left-6 transition-[top] duration-200 ${
          leftPanelCollapsed ? 'top-4 lg:top-12' : 'top-4 sm:top-5'
        }`}
      >
        <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#76716C]">
          <span>01 · TECHNICAL LINE STUDIO</span>
          {sketchFocusedPart && (
            <button
              type="button"
              onClick={() => setSketchState({ sketchFocusedPart: null })}
              className="pointer-events-auto rounded bg-[#2A2826] px-1.5 py-0.5 text-[9px] text-[#E2DEDA] cursor-pointer"
            >
              Reset Focus (Esc)
            </button>
          )}
        </div>
        <h1 className="font-display text-2xl font-bold leading-[0.98] tracking-[-0.03em] text-[#2C2825] sm:text-[38px]">
          {assemblyHeadline}
        </h1>
        <p className="text-[12px] font-medium leading-snug text-[#4A4540]">
          {assemblySubline}
        </p>
        <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-[4px] border border-[#2C2825]/18 bg-[#E8E3DE]/90 p-0.5 backdrop-blur-xs">
          {(
            [
              { id: 'combined', label: 'Full Car' },
              { id: 'engine', label: 'Power Unit' },
              { id: 'vehicle', label: 'Chassis' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSubject(opt.id)}
              className={`rounded-[3px] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide transition-colors cursor-pointer ${
                subject === opt.id
                  ? 'bg-[#2C2825] text-[#DFD9D4]'
                  : 'text-[#4A4540] hover:bg-[#2C2825]/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top-Right Compact Engineering Title Block with Live Dimensions */}
      {showDimensions && (
        <div className="pointer-events-none absolute top-4 right-5 hidden rounded-xl border border-[#4A4744]/18 bg-[#EAE7E3]/88 px-3.5 py-2.5 backdrop-blur-xs md:block">
          <div className="flex items-center justify-between gap-4 border-b border-[#4A4744]/14 pb-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2A2826]">
              {projectName} · SHEET A3
            </span>
            <span className="font-mono text-[10px] text-[#76716C]">
              EXPLODE {Math.round(explodeProgress * 100)}%
            </span>
          </div>
          <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-[#4A4744] tabular-nums">
            <div>
              WB {wbM.toFixed(2)} m · Track {trackM.toFixed(2)} m · H {totalHeightM.toFixed(2)} m
            </div>
            <div>
              PU {perf.displacementL.toFixed(2)} L {engine.layout.toUpperCase()} ({engine.boreMm}×
              {engine.strokeMm} mm) · {Math.round(perf.peakPowerHp)} HP
            </div>
            <div>
              Aero Cd {aero.cd.toFixed(3)} · Af {aero.frontalAreaM2.toFixed(2)} m² · L/D{' '}
              {aero.ldRatio.toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {/* Click-to-Inspect Focus Banner */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 md:block">
        {sketchFocusedPart ? (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-[#222120]/95 px-3.5 py-1.5 text-[11px] font-medium text-[#F6F4F2] shadow-lg backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-[#FF4B4B]" />
            <span>
              Inspecting:{' '}
              <strong className="font-semibold">
                {breakdown.items.find((it) => it.id === sketchFocusedPart)?.label ??
                  sketchFocusedPart.replace(/^auto_\d+_/, '').replace(/_/g, ' ')}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setSketchState({ sketchFocusedPart: null })}
              className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] text-[#E6E2DC] hover:bg-white/20 cursor-pointer"
            >
              Snap back (Esc)
            </button>
          </div>
        ) : explodeProgress <= 0.04 ? (
          <div className="rounded-full bg-[#222120]/75 px-3 py-1 text-[10px] font-medium text-[#E6E2DC]/90 backdrop-blur-xs">
            Click any part on the car to pull it out &amp; inspect
          </div>
        ) : null}
      </div>

      {/* Bottom-Right Unified Hardware Dock: Dark Mass Breakdown + Stacked Ruler Scrubber (Desktop) */}
      <div className="pointer-events-auto absolute right-5 bottom-4 hidden w-[328px] flex-col gap-2.5 md:flex">
        {/* Card 1: Mass breakdown */}
        <div className="rounded-xl bg-[#222120] p-3.5 text-[#F6F4F2] shadow-xl">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[13px] font-semibold tracking-tight">
                Mass breakdown
              </h2>
              <span className="text-[10px] font-medium text-[#9B958F]">
                est.
              </span>
            </div>
            <div className="font-mono text-sm font-semibold tabular-nums text-[#F6F4F2]">
              {breakdown.totalMassKg.toLocaleString()} kg
            </div>
          </div>

          {/* Segmented Color Bar */}
          <div
            className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-white/8"
            role="img"
            aria-label="Mass breakdown proportional bar"
          >
            {breakdown.items.map((it) => {
              const dimmed = sketchFocusedPart && sketchFocusedPart !== it.id;
              return (
                <button
                  key={`seg-${it.id}`}
                  type="button"
                  title={`${it.label}: ${it.massKg} kg (${it.pct.toFixed(1)}%)`}
                  onClick={() =>
                    setSketchState({
                      sketchFocusedPart: sketchFocusedPart === it.id ? null : it.id,
                    })
                  }
                  style={{
                    width: `${Math.max(1.5, it.pct)}%`,
                    backgroundColor: it.color,
                    opacity: dimmed ? 0.25 : 1,
                  }}
                  className="h-full transition-opacity cursor-pointer"
                />
              );
            })}
          </div>

          {/* 3-Column Compact Legend */}
          <div className="mt-2.5 grid grid-cols-3 gap-x-2 gap-y-1">
            {breakdown.items.map((it) => {
              const active = sketchFocusedPart === it.id;
              const dimmed = sketchFocusedPart && !active;
              return (
                <button
                  key={`leg-${it.id}`}
                  type="button"
                  title={`${it.label}: ${it.massKg} kg (${it.pct.toFixed(1)}%)`}
                  onClick={() =>
                    setSketchState({ sketchFocusedPart: active ? null : it.id })
                  }
                  onMouseEnter={() => setSketchState({ sketchHoveredPart: it.id })}
                  onMouseLeave={() => setSketchState({ sketchHoveredPart: null })}
                  className={`flex min-w-0 items-center gap-1.5 rounded px-1 py-0.5 text-left text-[10px] transition-opacity cursor-pointer ${
                    active ? 'bg-white/12' : 'hover:bg-white/8'
                  } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: it.color }}
                  />
                  <span className="truncate text-[#E5E1DC]">
                    {customPartNames[it.id] ?? it.chipLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Card 2: Compact Dark Hairline Ruler Scrubber */}
        <div className="rounded-xl bg-[#222120] px-3 py-2 text-[#F6F4F2] shadow-xl">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!explodePlaying && explodeProgress >= 0.995) {
                  setSketchState({ explodeProgress: 0, explodePlaying: true });
                } else {
                  setSketchState({ explodePlaying: !explodePlaying });
                }
              }}
              aria-label={
                explodePlaying
                  ? 'Pause explode animation (Space)'
                  : 'Play explode animation (Space)'
              }
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FF4B4B] text-white hover:brightness-110 cursor-pointer"
            >
              {explodePlaying ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3" />
              )}
            </button>

            {/* 57 Hairline Tick Marks + 3px Red Needle Playhead */}
            <div
              ref={rulerRef}
              role="slider"
              aria-label="Explode assembly timeline"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(explodeProgress * 100)}
              tabIndex={0}
              onPointerDown={(e) => {
                scrubbingRef.current = true;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.min(
                  1,
                  Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))
                );
                setSketchState({ explodeProgress: ratio, explodePlaying: false });
              }}
              className="relative flex h-5 flex-1 items-center justify-between cursor-ew-resize touch-none"
            >
              {Array.from({ length: 57 }).map((_, idx) => {
                const isMajor = idx % 8 === 0;
                return (
                  <span
                    key={idx}
                    className={`w-[1px] ${
                      isMajor
                        ? 'h-3 bg-[#F6F4F2]/55'
                        : 'h-2 bg-[#F6F4F2]/16'
                    }`}
                  />
                );
              })}
              {/* 3px Red Needle Playhead */}
              <span
                style={{ left: `${explodeProgress * 100}%` }}
                className="pointer-events-none absolute top-0.5 h-4 w-[3px] -translate-x-1/2 rounded-xs bg-[#FF4B4B]"
              />
            </div>

            <span className="w-8 shrink-0 text-right font-mono text-[10px] font-semibold text-[#F6F4F2] tabular-nums">
              {Math.round(explodeProgress * 100)}%
            </span>
          </div>

          <div className="mt-1.5 flex items-center justify-between border-t border-white/8 pt-1.5 font-mono text-[10px] text-[#B0ABA5]">
            <button
              type="button"
              onClick={cycleSpeed}
              title="Cycle animation playback speed"
              className="rounded px-1.5 py-0.5 hover:bg-white/10 hover:text-[#F6F4F2] cursor-pointer"
            >
              {explodeSpeed}×
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowHiddenLines(!showHiddenLines)}
                title="Toggle dashed occluded hidden lines"
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 cursor-pointer ${
                  showHiddenLines
                    ? 'bg-white/16 text-[#F6F4F2]'
                    : 'hover:bg-white/10 hover:text-[#F6F4F2]'
                }`}
              >
                <Eye className="h-2.5 w-2.5" />
                Hidden
              </button>
              <button
                type="button"
                onClick={() => setSketchState({ sketchCenterlines: !sketchCenterlines })}
                title="Toggle rotational centerlines"
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 cursor-pointer ${
                  sketchCenterlines
                    ? 'bg-white/16 text-[#F6F4F2]'
                    : 'hover:bg-white/10 hover:text-[#F6F4F2]'
                }`}
              >
                <GitBranch className="h-2.5 w-2.5" />
                Axes
              </button>
              <button
                type="button"
                onClick={() => setSketchState({ sketchLeaders: !sketchLeaders })}
                title="Toggle 45° leader lines"
                className={`rounded px-1.5 py-0.5 cursor-pointer ${
                  sketchLeaders
                    ? 'bg-white/16 text-[#F6F4F2]'
                    : 'hover:bg-white/10 hover:text-[#F6F4F2]'
                }`}
              >
                Lead
              </button>
              <button
                type="button"
                onClick={() => setSketchState({ sketchAutoOrbit: !sketchAutoOrbit })}
                title="Toggle gentle turntable orbit"
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 cursor-pointer ${
                  sketchAutoOrbit
                    ? 'bg-[#FF4B4B] text-white'
                    : 'hover:bg-white/10 hover:text-[#F6F4F2]'
                }`}
              >
                <RotateCw className="h-2.5 w-2.5" />
                Orbit
              </button>
              <button
                type="button"
                onClick={triggerSketchReveal}
                title="Replay ink line-draw animation"
                className="rounded p-1 hover:bg-white/10 hover:text-[#F6F4F2] cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Simplified Bottom Sheet (<= 768px / 390x844) */}
      <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-20 md:hidden">
        <div className="rounded-xl bg-[#222120] p-3 text-[#F6F4F2] shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSketchState({
                    explodePlaying: !explodePlaying,
                    explodeProgress: !explodePlaying && explodeProgress >= 0.995 ? 0 : explodeProgress,
                  })
                }
                aria-label="Play/Pause explode"
                className="flex h-7 w-7 items-center justify-center rounded-md bg-[#FF4B4B] text-white"
              >
                {explodePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(explodeProgress * 100)}
                onChange={(e) =>
                  setSketchState({
                    explodeProgress: Number(e.target.value) / 100,
                    explodePlaying: false,
                  })
                }
                aria-label="Explode percentage"
                className="w-28 accent-[#FF4B4B]"
              />
              <span className="font-mono text-xs font-semibold tabular-nums">
                {Math.round(explodeProgress * 100)}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMobileSheetOpen((v) => !v)}
              className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium"
            >
              <span>{breakdown.totalMassKg.toLocaleString()} kg</span>
              {mobileSheetOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {mobileSheetOpen && (
            <div className="mt-3 space-y-2.5 border-t border-white/10 pt-2.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                {breakdown.items.map((it) => (
                  <div
                    key={`mseg-${it.id}`}
                    style={{ width: `${Math.max(1.5, it.pct)}%`, backgroundColor: it.color }}
                    className="h-full"
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 max-h-36 overflow-y-auto pr-2.5">
                {breakdown.items.map((it) => (
                  <div
                    key={`mleg-${it.id}`}
                    className="flex items-center justify-between gap-1 text-[10px]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: it.color }}
                      />
                      <span className="truncate text-[#E5E1DC]">{it.label}</span>
                    </span>
                    <span className="font-mono text-[#9A948E]">{it.massKg}kg</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowHiddenLines(!showHiddenLines)}
                  className={`rounded px-2 py-1 text-[10px] ${
                    showHiddenLines ? 'bg-[#D94432] text-white' : 'bg-white/10 text-[#E5E1DC]'
                  }`}
                >
                  Hidden Lines
                </button>
                <button
                  type="button"
                  onClick={() => setSketchState({ sketchCenterlines: !sketchCenterlines })}
                  className={`rounded px-2 py-1 text-[10px] ${
                    sketchCenterlines ? 'bg-[#D94432] text-white' : 'bg-white/10 text-[#E5E1DC]'
                  }`}
                >
                  Centerlines
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
