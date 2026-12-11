import { useStudioStore } from '../../store/useStudioStore';
import { Card } from '../ui';

export function MultiChannelTrace() {
  const history = useStudioStore((s) => s.telemetry.history);
  const telemetry = useStudioStore((s) => s.telemetry);
  const redline = useStudioStore((s) => s.engine.redlineRpm);
  const mode = useStudioStore((s) => s.mode);

  const isSketch = mode === 'sketch';
  const width = 276;
  const bandH = 44;

  const buildPath = (
    selector: (pt: (typeof history)[number]) => number,
    maxVal: number
  ) => {
    if (history.length < 2) return '';
    return history
      .map((pt, idx) => {
        const x = (idx / Math.max(1, history.length - 1)) * width;
        const clamped = Math.max(0, Math.min(1, selector(pt) / Math.max(1, maxVal)));
        const y = bandH - 4 - clamped * (bandH - 10);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const maxSpeed = 360;
  const maxPower = Math.max(800, telemetry.powerHp * 1.15);
  const maxForce = Math.max(3000, telemetry.dragN * 1.25);

  const channels = [
    {
      label: 'Velocity',
      unit: 'km/h',
      val: telemetry.speedKmh.toFixed(1),
      color: isSketch ? '#0284c7' : '#38bdf8',
      path: buildPath((p) => p.speedKmh, maxSpeed),
    },
    {
      label: 'Engine RPM',
      unit: 'RPM',
      val: Math.round(telemetry.rpm).toString(),
      color: isSketch ? '#ea580c' : '#f59e0b',
      path: buildPath((p) => p.rpm, redline),
    },
    {
      label: 'Output Power',
      unit: 'HP',
      val: Math.round(telemetry.powerHp).toString(),
      color: isSketch ? '#059669' : '#22c55e',
      path: buildPath((p) => p.powerHp, maxPower),
    },
    {
      label: 'Aero Drag',
      unit: 'N',
      val: Math.round(telemetry.dragN).toString(),
      color: isSketch ? '#dc2626' : '#f97316',
      path: buildPath((p) => p.dragN, maxForce),
    },
  ];

  return (
    <Card padding="sm" className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-display text-xs font-semibold text-[var(--mf-text)]">
          Live Traces
        </span>
        <span className="font-mono text-[11px] text-[var(--mf-text-subtle)]">
          t = {telemetry.t.toFixed(1)}s
        </span>
      </div>

      <div className="space-y-1.5">
        {channels.map((ch) => (
          <div
            key={ch.label}
            className="rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2 py-1.5"
          >
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span className="font-medium" style={{ color: ch.color }}>
                {ch.label}
              </span>
              <span className="font-mono text-[var(--mf-text)]">
                <strong className="font-semibold">{ch.val}</strong>{' '}
                <span className="text-[10px] text-[var(--mf-text-subtle)]">{ch.unit}</span>
              </span>
            </div>
            <svg viewBox={`0 0 ${width} ${bandH}`} className="h-8 w-full overflow-hidden">
              <line
                x1="0"
                y1={bandH / 2}
                x2={width}
                y2={bandH / 2}
                stroke={isSketch ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.07)'}
                strokeDasharray="3 3"
              />
              {ch.path ? (
                <path
                  d={ch.path}
                  fill="none"
                  stroke={ch.color}
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
              ) : (
                <line
                  x1="0"
                  y1={bandH - 5}
                  x2={width}
                  y2={bandH - 5}
                  stroke={ch.color}
                  strokeOpacity="0.35"
                  strokeWidth="1"
                />
              )}
            </svg>
          </div>
        ))}
      </div>
    </Card>
  );
}
