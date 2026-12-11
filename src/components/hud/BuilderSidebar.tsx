import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Box,
  ChevronLeft,
  Flame,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { computeAeroMetrics } from '../../simulation/aeroSolver';
import { computeEnginePerformance } from '../../simulation/engineMath';
import {
  type AspirationType,
  type EngineLayout,
  type FinishType,
  type GearProfile,
  type PaintablePartId,
  useStudioStore,
} from '../../store/useStudioStore';
import { Badge, Button, Card, SegmentedControl, Slider, Toggle } from '../ui';
import { DynoChart } from './DynoChart';
import { RealModelMatchModal } from './RealModelMatchModal';

const PART_LABELS: { id: PaintablePartId; label: string }[] = [
  { id: 'body', label: 'Body Shell' },
  { id: 'aeroWing', label: 'Wing & Aero' },
  { id: 'valveCover', label: 'Valve Covers' },
  { id: 'engineBlock', label: 'Engine Block' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'calipers', label: 'Calipers' },
];

const COLOR_SWATCHES = [
  '#0ea5e9',
  '#f97316',
  '#dc2626',
  '#f59e0b',
  '#10b981',
  '#6366f1',
  '#a855f7',
  '#f8fafc',
  '#334155',
  '#0f172a',
];

const FINISHES: { id: FinishType; label: string }[] = [
  { id: 'metallic', label: 'Metallic' },
  { id: 'gloss', label: 'High Gloss' },
  { id: 'carbon', label: 'Carbon Weave' },
  { id: 'brushed', label: 'Brushed Alloy' },
  { id: 'matte', label: 'Satin Matte' },
];

export function BuilderSidebar({
  mobileOpen = false,
  onCloseMobile,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const mode = useStudioStore((s) => s.mode);
  const engine = useStudioStore((s) => s.engine);
  const vehicle = useStudioStore((s) => s.vehicle);
  const paint = useStudioStore((s) => s.paint);
  const selectedPart = useStudioStore((s) => s.selectedPart);
  const showDimensions = useStudioStore((s) => s.showDimensions);
  const showHiddenLines = useStudioStore((s) => s.showHiddenLines);
  const showCfdHeatmap = useStudioStore((s) => s.showCfdHeatmap);
  const simRunning = useStudioStore((s) => s.simRunning);
  const throttle = useStudioStore((s) => s.throttle);
  const manualRpm = useStudioStore((s) => s.manualRpm);
  const dynoAutoSweep = useStudioStore((s) => s.dynoAutoSweep);
  const telemetry = useStudioStore((s) => s.telemetry);

  const updateEngine = useStudioStore((s) => s.updateEngine);
  const updateVehicle = useStudioStore((s) => s.updateVehicle);
  const updatePartPaint = useStudioStore((s) => s.updatePartPaint);
  const setSelectedPart = useStudioStore((s) => s.setSelectedPart);
  const setShowDimensions = useStudioStore((s) => s.setShowDimensions);
  const setShowHiddenLines = useStudioStore((s) => s.setShowHiddenLines);
  const setShowCfdHeatmap = useStudioStore((s) => s.setShowCfdHeatmap);
  const setSimRunning = useStudioStore((s) => s.setSimRunning);
  const setThrottle = useStudioStore((s) => s.setThrottle);
  const setManualRpm = useStudioStore((s) => s.setManualRpm);
  const setDynoAutoSweep = useStudioStore((s) => s.setDynoAutoSweep);
  const triggerSimReset = useStudioStore((s) => s.triggerSimReset);
  const leftPanelCollapsed = useStudioStore((s) => s.leftPanelCollapsed);
  const leftPanelWidth = useStudioStore((s) => s.leftPanelWidth);
  const setShellState = useStudioStore((s) => s.setShellState);
  const [modelModalOpen, setModelModalOpen] = useState(false);

  const perf = useMemo(() => computeEnginePerformance(engine), [engine]);
  const aero = useMemo(
    () => computeAeroMetrics(vehicle, engine.redlineRpm),
    [vehicle, engine.redlineRpm]
  );

  const content = (
    <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-4"
        >
      {mode === 'sketch' && (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[var(--mf-plasma)]" />
              <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--mf-text)]">
                CAD Parameters
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant={showDimensions ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setShowDimensions(!showDimensions)}
              >
                {showDimensions ? 'Spec On' : 'Spec Off'}
              </Button>
              {onCloseMobile && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close builder drawer"
                  className="lg:hidden rounded p-1 text-[var(--mf-text-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <section className="space-y-2 rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)]/65 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--mf-text-subtle)]">
                  3D Mesh Source
                </div>
                <div className="truncate text-[11px] font-medium text-[var(--mf-text)]">
                  {vehicle.customModelUrl
                    ? vehicle.customModelTitle ?? 'Real 3D Model'
                    : vehicle.archetype && vehicle.archetype !== 'hypercar'
                      ? `Generic (${vehicle.archetype.replace(/_/g, ' ')})`
                      : 'FORGE ARC Procedural'}
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Box className="h-3 w-3" />}
                onClick={() => setModelModalOpen(true)}
              >
                Real 3D
              </Button>
            </div>
            {vehicle.customModelUrl && (
              <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--mf-text-muted)]">
                <span className="truncate">
                  {vehicle.customModelOrigin === 'sketchfab'
                    ? `Sketchfab · ${vehicle.customModelAuthor ?? ''}`
                    : vehicle.customModelLicense ?? 'Loaded'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateVehicle({
                      customModelUrl: undefined,
                      customModelTitle: undefined,
                      customModelAuthor: undefined,
                      customModelAuthorUrl: undefined,
                      customModelLicense: undefined,
                      customModelLicenseUrl: undefined,
                      customModelPageUrl: undefined,
                      customModelOrigin: undefined,
                      customModelViewOnly: undefined,
                    })
                  }
                  className="shrink-0 underline hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-[var(--mf-border)] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--mf-text)]">
                Power Unit
              </span>
              <span className="font-mono text-[11px] font-medium text-[var(--mf-text-muted)]">
                {perf.displacementL.toFixed(2)} L · {Math.round(perf.peakPowerHp)} HP
              </span>
            </div>

            <SegmentedControl
              layoutId="engine-layout-seg"
              size="sm"
              className="w-full"
              options={[
                { id: 'inline4' as EngineLayout, label: 'Inline-4' },
                { id: 'v6' as EngineLayout, label: 'V6' },
                { id: 'v8' as EngineLayout, label: 'V8' },
              ]}
              value={engine.layout}
              onChange={(layout) => updateEngine({ layout })}
            />

            <Slider
              label="Cylinder Bore"
              value={engine.boreMm}
              min={74}
              max={104}
              step={1}
              unit="mm"
              accent="ember"
              onChange={(boreMm) => updateEngine({ boreMm })}
            />
            <Slider
              label="Piston Stroke"
              value={engine.strokeMm}
              min={64}
              max={100}
              step={1}
              unit="mm"
              accent="ember"
              onChange={(strokeMm) => updateEngine({ strokeMm })}
            />
            {engine.layout !== 'inline4' && (
              <Slider
                label="Bank V-Angle"
                value={engine.vAngleDeg}
                min={60}
                max={90}
                step={5}
                unit="°"
                accent="ember"
                onChange={(vAngleDeg) => updateEngine({ vAngleDeg })}
              />
            )}

            <SegmentedControl
              layoutId="aspiration-seg"
              size="sm"
              className="w-full"
              options={[
                { id: 'na' as AspirationType, label: 'Natural' },
                { id: 'turbo' as AspirationType, label: 'Turbo' },
                { id: 'twin_turbo' as AspirationType, label: 'Twin-T' },
              ]}
              value={engine.aspiration}
              onChange={(aspiration) => updateEngine({ aspiration })}
            />

            {engine.aspiration !== 'na' && (
              <Slider
                label="Boost Pressure"
                value={engine.boostPsi}
                min={4}
                max={24}
                step={1}
                unit="PSI"
                accent="ember"
                onChange={(boostPsi) => updateEngine({ boostPsi })}
              />
            )}

            <Slider
              label="Redline Limit"
              value={engine.redlineRpm}
              min={6500}
              max={9500}
              step={100}
              unit="RPM"
              accent="ember"
              onChange={(redlineRpm) => updateEngine({ redlineRpm })}
            />
          </section>

          <section className="space-y-2 rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)]/65 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--mf-text-subtle)]">
                  3D Mesh Source
                </div>
                <div className="truncate text-[11px] font-medium text-[var(--mf-text)]">
                  {vehicle.customModelUrl
                    ? vehicle.customModelTitle ?? 'Real 3D Model'
                    : vehicle.archetype && vehicle.archetype !== 'hypercar'
                      ? `Generic (${vehicle.archetype.replace(/_/g, ' ')})`
                      : 'FORGE ARC Procedural'}
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Box className="h-3 w-3" />}
                onClick={() => setModelModalOpen(true)}
              >
                Real 3D
              </Button>
            </div>
            {vehicle.customModelUrl && (
              <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--mf-text-muted)]">
                <span className="truncate">
                  {vehicle.customModelOrigin === 'sketchfab'
                    ? `Sketchfab · ${vehicle.customModelAuthor ?? ''}`
                    : vehicle.customModelLicense ?? 'Loaded'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateVehicle({
                      customModelUrl: undefined,
                      customModelTitle: undefined,
                      customModelAuthor: undefined,
                      customModelAuthorUrl: undefined,
                      customModelLicense: undefined,
                      customModelLicenseUrl: undefined,
                      customModelPageUrl: undefined,
                      customModelOrigin: undefined,
                      customModelViewOnly: undefined,
                    })
                  }
                  className="shrink-0 underline hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-[var(--mf-border)] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--mf-text)]">
                Aero Bodywork
              </span>
              <span className="font-mono text-[11px] text-[var(--mf-text-muted)]">
                Cd {aero.cd.toFixed(3)} · {aero.frontalAreaM2.toFixed(2)} m²
              </span>
            </div>

            <Slider
              label="Nose Wedge"
              value={vehicle.noseHeight}
              min={0.25}
              max={0.65}
              step={0.01}
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={(noseHeight) => updateVehicle({ noseHeight })}
            />
            <Slider
              label="Cabin Rake"
              value={vehicle.cabinRake}
              min={0.25}
              max={0.75}
              step={0.01}
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={(cabinRake) => updateVehicle({ cabinRake })}
            />
            <Slider
              label="Fastback Taper"
              value={vehicle.tailTaper}
              min={0.25}
              max={0.85}
              step={0.01}
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={(tailTaper) => updateVehicle({ tailTaper })}
            />
            <Slider
              label="Ride Height"
              value={vehicle.rideHeightMm}
              min={60}
              max={160}
              step={2}
              unit="mm"
              onChange={(rideHeightMm) => updateVehicle({ rideHeightMm })}
            />
            <Slider
              label="Rear Wing Angle"
              value={vehicle.rearWingAngleDeg}
              min={0}
              max={22}
              step={1}
              unit="°"
              onChange={(rearWingAngleDeg) => updateVehicle({ rearWingAngleDeg })}
            />
            <Slider
              label="Curb Mass"
              value={vehicle.chassisMassKg}
              min={850}
              max={1800}
              step={10}
              unit="kg"
              onChange={(chassisMassKg) => updateVehicle({ chassisMassKg })}
            />

            <Toggle
              label="Hidden Dashed Lines"
              description="Show faint internal wireframe edges"
              checked={showHiddenLines}
              onChange={setShowHiddenLines}
            />
          </section>
        </>
      )}

      {mode === 'paint' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--mf-plasma)]" />
              <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--mf-text)]">
                Livery & Composites
              </h2>
            </div>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close paint drawer"
                className="lg:hidden rounded p-1 text-[var(--mf-text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
            Click any component on the 3D chassis or select a zone below to customize paint and surface material.
          </p>

          {vehicle.customModelViewOnly && (
            <div className="flex items-start gap-2 rounded-[var(--mf-radius-md)] border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-300">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>View-only (CC BY-ND):</strong> Recoloring is disabled to comply with the author&apos;s No-Derivatives license.
              </span>
            </div>
          )}

          <div className={vehicle.customModelViewOnly ? 'pointer-events-none opacity-45' : ''}>
          <div className="grid grid-cols-2 gap-2">
            {PART_LABELS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPart(p.id)}
                className={`flex items-center gap-2 rounded-[var(--mf-radius-md)] border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  selectedPart === p.id
                    ? 'border-[var(--mf-plasma)] bg-[#38bdf8]/12 text-[var(--mf-text)]'
                    : 'border-[var(--mf-border)] bg-[var(--mf-bg-2)] text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-white/30"
                  style={{ backgroundColor: paint[p.id].color }}
                />
                <span className="truncate">{p.label}</span>
              </button>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-[var(--mf-border)] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--mf-text)]">Color Palette</span>
              <input
                type="color"
                aria-label="Custom color picker"
                value={paint[selectedPart].color}
                onChange={(e) => updatePartPaint(selectedPart, { color: e.target.value })}
                className="h-6 w-10 cursor-pointer rounded border border-[var(--mf-border-strong)] bg-transparent"
              />
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updatePartPaint(selectedPart, { color: hex })}
                  aria-label={`Select color ${hex}`}
                  className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer hover:scale-110 ${
                    paint[selectedPart].color.toLowerCase() === hex
                      ? 'border-white ring-2 ring-[var(--mf-plasma)]'
                      : 'border-white/15'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[var(--mf-border)] pt-3.5">
            <div className="text-xs font-semibold text-[var(--mf-text)]">Surface Finish</div>
            <div className="grid grid-cols-2 gap-2">
              {FINISHES.map((fin) => (
                <button
                  key={fin.id}
                  type="button"
                  onClick={() => updatePartPaint(selectedPart, { finish: fin.id })}
                  className={`rounded-[var(--mf-radius-md)] border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    paint[selectedPart].finish === fin.id
                      ? 'border-[var(--mf-plasma)] bg-[#38bdf8]/12 text-[var(--mf-plasma)]'
                      : 'border-[var(--mf-border)] bg-[var(--mf-bg-2)] text-[var(--mf-text-muted)] hover:text-[var(--mf-text)]'
                  }`}
                >
                  {fin.label}
                </button>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}

      {mode === 'dyno' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[var(--mf-ember)]" />
              <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--mf-text)]">
                Engine Dyno Cell
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant={simRunning ? 'secondary' : 'ember'}
                size="sm"
                leftIcon={simRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                onClick={() => setSimRunning(!simRunning)}
              >
                {simRunning ? 'Hold' : 'Run'}
              </Button>
              {onCloseMobile && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close dyno drawer"
                  className="lg:hidden rounded p-1 text-[var(--mf-text-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <DynoChart />

          <div className="space-y-3 border-t border-[var(--mf-border)] pt-3.5">
            <Toggle
              label="Auto RPM Sweep"
              description="Continuously sweeps idle to redline"
              checked={dynoAutoSweep}
              accent="ember"
              onChange={setDynoAutoSweep}
            />

            {!dynoAutoSweep && (
              <Slider
                label="Manual Target RPM"
                value={manualRpm}
                min={1000}
                max={engine.redlineRpm}
                step={100}
                unit="RPM"
                accent="ember"
                onChange={setManualRpm}
              />
            )}

            <Slider
              label="Throttle Demand"
              value={throttle}
              min={0.1}
              max={1.0}
              step={0.05}
              accent="ember"
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={setThrottle}
            />
          </div>

          <Card padding="sm" className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] text-[var(--mf-text-subtle)]">Peak Power</div>
              <div className="font-mono text-xs font-semibold text-[#fb923c]">
                {Math.round(perf.peakPowerHp)} HP @ {perf.peakPowerRpm}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--mf-text-subtle)]">Peak Torque</div>
              <div className="font-mono text-xs font-semibold text-[var(--mf-plasma)]">
                {Math.round(perf.peakTorqueNm)} Nm @ {perf.peakTorqueRpm}
              </div>
            </div>
          </Card>
        </div>
      )}

      {mode === 'windtunnel' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wind className="h-4 w-4 text-[var(--mf-plasma)]" />
              <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--mf-text)]">
                Aero Wind Tunnel
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={triggerSimReset}
              >
                Launch
              </Button>
              <Button
                variant={simRunning ? 'secondary' : 'plasma'}
                size="sm"
                onClick={() => setSimRunning(!simRunning)}
                aria-label={simRunning ? 'Pause simulation' : 'Resume simulation'}
              >
                {simRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </Button>
              {onCloseMobile && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close aero drawer"
                  className="lg:hidden rounded p-1 text-[var(--mf-text-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <Card padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Badge tone={telemetry.reachedTarget ? 'success' : 'warning'} dot>
                Target {vehicle.targetSpeedKmh} km/h
              </Badge>
              <span className="font-mono text-xs font-semibold text-[var(--mf-text)]">
                Peak {telemetry.peakSpeedKmh.toFixed(1)} km/h
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
              {telemetry.bottleneck}
            </p>
          </Card>

          <Slider
            label="Target Speed Goal"
            value={vehicle.targetSpeedKmh}
            min={180}
            max={380}
            step={10}
            unit="km/h"
            onChange={(targetSpeedKmh) => updateVehicle({ targetSpeedKmh })}
          />

          <Slider
            label="Throttle Pedal"
            value={throttle}
            min={0.1}
            max={1.0}
            step={0.05}
            accent="ember"
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={setThrottle}
          />

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--mf-text-muted)]">
              6-Speed Gearbox
            </div>
            <SegmentedControl
              layoutId="gearbox-seg"
              size="sm"
              className="w-full"
              options={[
                { id: 'acceleration' as GearProfile, label: 'Short' },
                { id: 'balanced' as GearProfile, label: 'Mid' },
                { id: 'top_speed_300' as GearProfile, label: '300+ Tall' },
              ]}
              value={vehicle.gearProfile}
              onChange={(gearProfile) => updateVehicle({ gearProfile })}
            />
          </div>

          <Slider
            label="Rear Wing Angle"
            value={vehicle.rearWingAngleDeg}
            min={0}
            max={22}
            step={1}
            unit="°"
            onChange={(rearWingAngleDeg) => updateVehicle({ rearWingAngleDeg })}
          />

          <Toggle
            label="Surface Pressure (Cp)"
            description="Map stagnation & suction across shell"
            checked={showCfdHeatmap}
            accent="ember"
            onChange={setShowCfdHeatmap}
          />

          <Card padding="sm" className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="text-[11px] text-[var(--mf-text-subtle)]">Drag (Cd)</div>
              <div className="font-mono text-xs font-semibold text-[var(--mf-text)]">
                {aero.cd.toFixed(3)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--mf-text-subtle)]">Frontal Area</div>
              <div className="font-mono text-xs font-semibold text-[var(--mf-text)]">
                {aero.frontalAreaM2.toFixed(2)} m²
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--mf-text-subtle)]">
                Req @ {vehicle.targetSpeedKmh}
              </div>
              <div className="font-mono text-xs font-semibold text-[#fb923c]">
                {Math.round(aero.powerRequiredAtTargetHp)} HP
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--mf-text-subtle)]">Gear Limit</div>
              <div className="font-mono text-xs font-semibold text-[var(--mf-plasma)]">
                {Math.round(aero.maxGearSpeedKmh)} km/h
              </div>
            </div>
          </Card>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </div>
  );

  return (
    <>
      {/* Desktop Docked Panel (Collapsible & Resizable) */}
      {!leftPanelCollapsed && (
        <aside
          style={{ width: leftPanelWidth }}
          className="mf-glass-subtle relative hidden h-full shrink-0 flex-col overflow-hidden border-y-0 border-l-0 lg:flex"
        >
          <div className="flex items-center justify-between border-b border-[var(--mf-border)] px-3.5 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--mf-text-subtle)]">
              Inspector
            </span>
            <button
              type="button"
              onClick={() => setShellState({ leftPanelCollapsed: true })}
              aria-label="Collapse builder dock"
              className="rounded p-1 text-[var(--mf-text-muted)] hover:bg-[var(--mf-bg-3)] hover:text-[var(--mf-text)] cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          {content}
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            onClick={onCloseMobile}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
          />
          <aside className="mf-glass relative z-10 flex h-full w-[min(86vw,320px)] flex-col overflow-hidden">
            {content}
          </aside>
        </div>
      )}

      <RealModelMatchModal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
      />
    </>
  );
}
