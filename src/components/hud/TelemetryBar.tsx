import { useStudioStore } from '../../store/useStudioStore';
import { Badge } from '../ui';

const SHIFT_LEDS = 14;

export function TelemetryBar() {
  const mode = useStudioStore((s) => s.mode);
  const engine = useStudioStore((s) => s.engine);
  const vehicle = useStudioStore((s) => s.vehicle);
  const telemetry = useStudioStore((s) => s.telemetry);

  const isSketch = mode === 'sketch';
  const rpmRatio = Math.min(1, telemetry.rpm / engine.redlineRpm);
  const activeLeds = Math.round(rpmRatio * SHIFT_LEDS);

  return (
    <footer className="mf-glass-subtle z-20 flex shrink-0 flex-wrap items-center justify-between gap-3 border-x-0 border-b-0 px-3.5 py-2">
      {/* Left: Gear, Speed & Shift Indicator */}
      <div className="flex items-center gap-3.5">
        {mode === 'windtunnel' && (
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[var(--mf-radius-sm)] border border-[#f97316]/45 bg-[#f97316]/12 font-mono text-base font-bold text-[#fb923c]">
              {telemetry.gear}
            </div>
            <div className="leading-none">
              <div className="font-mono text-xl font-bold tracking-tight text-[var(--mf-plasma)]">
                {Math.round(telemetry.speedKmh)}
              </div>
              <div className="text-[10px] font-medium text-[var(--mf-text-subtle)]">km/h</div>
            </div>
          </div>
        )}

        {/* Shift LEDs + RPM */}
        <div className="space-y-1">
          <div className="flex items-center gap-1">
            {Array.from({ length: SHIFT_LEDS }).map((_, idx) => {
              const lit = idx < activeLeds;
              let ledClass = isSketch ? 'bg-slate-200' : 'bg-[var(--mf-bg-3)]';
              if (lit) {
                if (idx < 6) ledClass = 'bg-[#38bdf8] shadow-[0_0_6px_rgba(56,189,248,0.5)]';
                else if (idx < 11) ledClass = 'bg-[#f97316] shadow-[0_0_6px_rgba(249,115,22,0.5)]';
                else ledClass = 'bg-[#ef4444] shadow-[0_0_8px_rgba(239,68,68,0.6)]';
              }
              return <span key={idx} className={`h-1.5 w-2 rounded-full ${ledClass}`} />;
            })}
          </div>
          <div className="flex items-center justify-between gap-3 font-mono text-[11px]">
            <span className="font-semibold text-[var(--mf-text)]">
              {Math.round(telemetry.rpm)} RPM
            </span>
            <span className="hidden sm:inline text-[var(--mf-text-subtle)]">
              Max {engine.redlineRpm}
            </span>
          </div>
        </div>

        <div className="hidden sm:block h-7 w-px bg-[var(--mf-border)]" />

        <div className="hidden sm:block">
          <div className="text-[10px] font-medium text-[var(--mf-text-subtle)]">Power Unit</div>
          <div className="font-mono text-xs font-semibold text-[var(--mf-text)]">
            {Math.round(telemetry.powerHp)} HP{' '}
            <span className="text-[var(--mf-text-muted)]">· {Math.round(telemetry.torqueNm)} Nm</span>
          </div>
        </div>

        {mode === 'windtunnel' && (
          <div className="hidden md:flex items-center gap-4">
            <div>
              <div className="text-[10px] text-[var(--mf-text-subtle)]">Air Drag</div>
              <div className="font-mono text-xs font-semibold text-[#fb923c]">
                {Math.round(telemetry.dragN)} N
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[var(--mf-text-subtle)]">Downforce</div>
              <div className="font-mono text-xs font-semibold text-[var(--mf-plasma)]">
                {Math.round(telemetry.downforceN)} N
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[var(--mf-text-subtle)]">Accel</div>
              <div className="font-mono text-xs font-semibold text-[var(--mf-text)]">
                {(telemetry.accelMs2 / 9.81).toFixed(2)} G
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right: Sector Splits or Guidance */}
      <div className="flex items-center gap-2">
        {mode === 'windtunnel' ? (
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            <Badge tone="neutral">
              0–100:{' '}
              <strong className="text-[var(--mf-text)]">
                {telemetry.zeroTo100S !== null ? `${telemetry.zeroTo100S.toFixed(2)}s` : '—'}
              </strong>
            </Badge>
            <Badge tone="neutral" className="hidden sm:inline-flex">
              0–200:{' '}
              <strong className="text-[var(--mf-text)]">
                {telemetry.zeroTo200S !== null ? `${telemetry.zeroTo200S.toFixed(2)}s` : '—'}
              </strong>
            </Badge>
            <Badge tone={telemetry.reachedTarget ? 'success' : 'ember'}>
              0–{vehicle.targetSpeedKmh}:{' '}
              <strong>
                {telemetry.zeroToTargetS !== null
                  ? `${telemetry.zeroToTargetS.toFixed(2)}s`
                  : 'Running'}
              </strong>
            </Badge>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-3 text-xs text-[var(--mf-text-muted)]">
            <span>
              Coolant{' '}
              <strong className="font-mono text-[var(--mf-text)]">
                {Math.round(telemetry.coolantTempC)}°C
              </strong>
            </span>
            <span className="text-[var(--mf-text-subtle)]">Drag to orbit · Scroll to zoom</span>
          </div>
        )}
      </div>
    </footer>
  );
}
