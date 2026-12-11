import { useId } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  formatValue?: (val: number) => string;
  accent?: 'ember' | 'plasma';
  ticks?: number;
  onChange: (val: number) => void;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  formatValue,
  accent = 'plasma',
  ticks = 5,
  onChange,
}: SliderProps) {
  const id = useId();
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(0.0001, max - min)) * 100));
  const displayValue = formatValue ? formatValue(value) : `${value}${unit ? ` ${unit}` : ''}`;

  const fillGradient =
    accent === 'ember'
      ? 'from-[#f97316] to-[#f59e0b]'
      : 'from-[#0ea5e9] to-[#22d3ee]';

  const thumbBorder =
    accent === 'ember' ? 'border-[#fb923c]' : 'border-[#38bdf8]';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[12px] font-medium text-[var(--mf-text-muted)]"
        >
          {label}
        </label>
        <span className="font-mono text-[12px] font-semibold tabular-nums text-[var(--mf-text)]">
          {displayValue}
        </span>
      </div>

      <div className="relative flex h-5 items-center">
        {/* Track Background */}
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--mf-bg-3)]">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${fillGradient} transition-[width] duration-75`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Subtle Tick Marks */}
        {ticks > 1 && (
          <div className="pointer-events-none absolute inset-x-0 top-3.5 flex justify-between px-0.5">
            {Array.from({ length: ticks }).map((_, idx) => (
              <span
                key={idx}
                className="h-1 w-px bg-[var(--mf-border-strong)]"
              />
            ))}
          </div>
        )}

        {/* Custom Thumb */}
        <div
          className={`pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 ${thumbBorder} bg-[var(--mf-bg-1)] shadow-sm transition-transform duration-150`}
          style={{ left: `${pct}%` }}
        />

        {/* Accessible Native Range Input */}
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
