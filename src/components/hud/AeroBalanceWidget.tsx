import { useMemo } from 'react';
import { computeAeroMetrics } from '../../simulation/aeroSolver';
import { computeEnginePerformance } from '../../simulation/engineMath';
import { useStudioStore } from '../../store/useStudioStore';
import { Badge, Card } from '../ui';

export function AeroBalanceWidget() {
  const mode = useStudioStore((s) => s.mode);
  const vehicle = useStudioStore((s) => s.vehicle);
  const engine = useStudioStore((s) => s.engine);
  const telemetry = useStudioStore((s) => s.telemetry);

  const isSketch = mode === 'sketch';
  const aero = useMemo(
    () => computeAeroMetrics(vehicle, engine.redlineRpm),
    [vehicle, engine.redlineRpm]
  );
  const perf = useMemo(() => computeEnginePerformance(engine), [engine]);

  const copY = 26 + ((60 - aero.frontBalancePct) / 34) * 58;
  const rearPct = (100 - aero.frontBalancePct).toFixed(1);

  const alerts: { label: string; tone: 'success' | 'warning' | 'danger' }[] = [
    {
      label: telemetry.reachedTarget
        ? `${vehicle.targetSpeedKmh} km/h target reached`
        : `Speed ${Math.round(telemetry.peakSpeedKmh)} / ${vehicle.targetSpeedKmh} km/h`,
      tone: telemetry.reachedTarget ? 'success' : 'warning',
    },
    {
      label:
        aero.maxGearSpeedKmh >= vehicle.targetSpeedKmh + 5
          ? `Gear headroom ${Math.round(aero.maxGearSpeedKmh)} km/h`
          : `Gear limited at ${Math.round(aero.maxGearSpeedKmh)} km/h`,
      tone: aero.maxGearSpeedKmh >= vehicle.targetSpeedKmh + 5 ? 'success' : 'danger',
    },
    {
      label:
        perf.peakPowerHp >= aero.powerRequiredAtTargetHp
          ? `Power surplus +${Math.round(perf.peakPowerHp - aero.powerRequiredAtTargetHp)} HP`
          : `Aero deficit −${Math.round(aero.powerRequiredAtTargetHp - perf.peakPowerHp)} HP`,
      tone: perf.peakPowerHp >= aero.powerRequiredAtTargetHp ? 'success' : 'danger',
    },
    {
      label:
        telemetry.coolantTempC > 103
          ? 'Coolant temperature elevated'
          : `Thermal ${Math.round(telemetry.coolantTempC)}°C nominal`,
      tone: telemetry.coolantTempC > 103 ? 'warning' : 'success',
    },
  ];

  return (
    <div className="space-y-2.5">
      <Card padding="sm" className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-display text-xs font-semibold text-[var(--mf-text)]">
            Aero Balance (CoP)
          </span>
          <span className="font-mono text-[11px] font-semibold text-[var(--mf-plasma)]">
            L/D {aero.ldRatio.toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-[92px_1fr] items-center gap-3">
          <svg viewBox="0 0 96 110" className="h-24 w-24">
            <rect
              x="2"
              y="2"
              width="92"
              height="106"
              rx="8"
              fill={isSketch ? '#f8fafc' : '#07090c'}
              stroke={isSketch ? '#cbd5e1' : 'rgba(255,255,255,0.08)'}
            />
            <line x1="14" y1="28" x2="82" y2="28" stroke="#64748b" strokeOpacity="0.45" strokeDasharray="2 2" />
            <line x1="14" y1="82" x2="82" y2="82" stroke="#64748b" strokeOpacity="0.45" strokeDasharray="2 2" />
            <path
              d="M48 10 L58 24 L66 42 L68 78 L72 94 L24 94 L28 78 L30 42 L38 24 Z"
              fill="none"
              stroke={isSketch ? '#0f172a' : '#38bdf8'}
              strokeWidth="1.5"
            />
            <circle
              cx="48"
              cy={copY}
              r="5"
              fill="rgba(56,189,248,0.22)"
              stroke={isSketch ? '#0284c7' : '#38bdf8'}
              strokeWidth="1.5"
            />
            <line x1="38" y1={copY} x2="58" y2={copY} stroke="#38bdf8" strokeWidth="1" />
            <line x1="48" y1={copY - 9} x2="48" y2={copY + 9} stroke="#38bdf8" strokeWidth="1" />
          </svg>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--mf-text-muted)]">Front DF</span>
              <span className="font-mono font-semibold text-[var(--mf-plasma)]">
                {aero.frontBalancePct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--mf-text-muted)]">Rear DF</span>
              <span className="font-mono font-semibold text-emerald-400">{rearPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--mf-text-muted)]">Cd / Cl</span>
              <span className="font-mono font-semibold text-[var(--mf-text)]">
                {aero.cd.toFixed(2)} / {aero.cl.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--mf-text-muted)]">Area</span>
              <span className="font-mono font-semibold text-[var(--mf-text)]">
                {aero.frontalAreaM2.toFixed(2)} m²
              </span>
            </div>
          </div>
        </div>
      </Card>

      <Card padding="sm" className="space-y-2">
        <div className="font-display text-xs font-semibold text-[var(--mf-text)]">
          Engineering Checks
        </div>
        <div className="flex flex-col gap-1.5">
          {alerts.map((al) => (
            <Badge key={al.label} tone={al.tone} dot pulse={al.tone === 'danger'} className="justify-start rounded-[var(--mf-radius-sm)] py-1">
              <span className="truncate">{al.label}</span>
            </Badge>
          ))}
        </div>
      </Card>
    </div>
  );
}
