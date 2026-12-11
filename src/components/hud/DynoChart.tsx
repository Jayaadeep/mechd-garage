import { useMemo } from 'react';
import { computeEnginePerformance } from '../../simulation/engineMath';
import { useStudioStore } from '../../store/useStudioStore';
import { Card } from '../ui';

export function DynoChart() {
  const engine = useStudioStore((s) => s.engine);
  const liveRpm = useStudioStore((s) => s.telemetry.rpm);

  const perf = useMemo(() => computeEnginePerformance(engine), [engine]);

  const width = 280;
  const height = 148;
  const padL = 30;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxY = Math.max(400, Math.ceil(Math.max(perf.peakPowerHp, perf.peakTorqueNm) / 100) * 100);
  const minRpm = 1000;
  const maxRpm = engine.redlineRpm;

  const toX = (rpm: number) =>
    padL + ((rpm - minRpm) / Math.max(1000, maxRpm - minRpm)) * plotW;
  const toY = (val: number) => padT + plotH - (val / maxY) * plotH;

  const hpPath = perf.curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.rpm).toFixed(1)} ${toY(pt.powerHp).toFixed(1)}`)
    .join(' ');

  const tqPath = perf.curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.rpm).toFixed(1)} ${toY(pt.torqueNm).toFixed(1)}`)
    .join(' ');

  const cursorX = toX(Math.max(minRpm, Math.min(maxRpm, liveRpm)));

  return (
    <Card padding="sm" className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-display font-semibold text-[var(--mf-text)]">Dyno Curve</span>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="flex items-center gap-1 text-[#fb923c]">
            <span className="inline-block h-1.5 w-3 rounded bg-[#f97316]" />
            {Math.round(perf.peakPowerHp)} HP
          </span>
          <span className="flex items-center gap-1 text-[var(--mf-plasma)]">
            <span className="inline-block h-1.5 w-3 rounded bg-[#38bdf8]" />
            {Math.round(perf.peakTorqueNm)} Nm
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + plotH * frac;
          const label = Math.round(maxY * (1 - frac));
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="rgba(148,163,184,0.14)"
                strokeWidth="1"
              />
              <text
                x={padL - 4}
                y={y + 3}
                textAnchor="end"
                className="fill-[var(--mf-text-subtle)] font-mono text-[8px]"
              >
                {label}
              </text>
            </g>
          );
        })}

        <path d={tqPath} fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 2" />
        <path d={hpPath} fill="none" stroke="#f97316" strokeWidth="2.4" />

        <line
          x1={cursorX}
          y1={padT}
          x2={cursorX}
          y2={padT + plotH}
          stroke="var(--mf-text)"
          strokeWidth="1"
          strokeOpacity="0.65"
        />

        <text x={padL} y={height - 5} className="fill-[var(--mf-text-subtle)] font-mono text-[8px]">
          1k
        </text>
        <text
          x={width - padR}
          y={height - 5}
          textAnchor="end"
          className="fill-[var(--mf-text-subtle)] font-mono text-[8px]"
        >
          {(maxRpm / 1000).toFixed(1)}k RPM
        </text>
      </svg>
    </Card>
  );
}
