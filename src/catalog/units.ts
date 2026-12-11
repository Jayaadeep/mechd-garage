import type { NumericSpec, SpecConfidence } from './schemas';

export type UnitSystem = 'metric' | 'imperial';

export function formatMass(kg: number | null, units: UnitSystem): string {
  if (kg === null || !Number.isFinite(kg)) return 'unknown';
  if (units === 'imperial') {
    return `${Math.round(kg * 2.20462).toLocaleString()} lb`;
  }
  return `${Math.round(kg).toLocaleString()} kg`;
}

export function formatLength(meters: number | null, units: UnitSystem, decimals = 2): string {
  if (meters === null || !Number.isFinite(meters)) return 'unknown';
  if (units === 'imperial') {
    const inches = meters * 39.3701;
    return `${inches.toFixed(1)} in`;
  }
  return `${meters.toFixed(decimals)} m`;
}

export function formatLengthMm(mm: number | null, units: UnitSystem): string {
  if (mm === null || !Number.isFinite(mm)) return 'unknown';
  if (units === 'imperial') {
    return `${(mm / 25.4).toFixed(2)} in`;
  }
  return `${mm.toFixed(1)} mm`;
}

export function formatPower(kw: number | null, units: UnitSystem): string {
  if (kw === null || !Number.isFinite(kw)) return 'unknown';
  if (units === 'imperial') {
    return `${Math.round(kw * 1.34102).toLocaleString()} hp`;
  }
  return `${Math.round(kw).toLocaleString()} kW`;
}

export function formatTorque(nm: number | null, units: UnitSystem): string {
  if (nm === null || !Number.isFinite(nm)) return 'unknown';
  if (units === 'imperial') {
    return `${Math.round(nm * 0.737562).toLocaleString()} lb-ft`;
  }
  return `${Math.round(nm).toLocaleString()} Nm`;
}

export function formatSpeed(ms: number | null, units: UnitSystem): string {
  if (ms === null || !Number.isFinite(ms)) return 'unknown';
  if (units === 'imperial') {
    return `${Math.round(ms * 2.23694)} mph`;
  }
  return `${Math.round(ms * 3.6)} km/h`;
}

export function formatDisplacement(cc: number | null, units: UnitSystem): string {
  if (cc === null || !Number.isFinite(cc)) return 'unknown';
  if (units === 'imperial') {
    return `${(cc * 0.0610237).toFixed(0)} cu in`;
  }
  return cc >= 1000 ? `${(cc / 1000).toFixed(2)} L` : `${Math.round(cc)} cc`;
}

export function formatArea(m2: number | null, units: UnitSystem): string {
  if (m2 === null || !Number.isFinite(m2)) return 'unknown';
  if (units === 'imperial') {
    return `${(m2 * 10.7639).toFixed(2)} ft²`;
  }
  return `${m2.toFixed(2)} m²`;
}

export function formatSpecValue(
  spec: NumericSpec,
  formatter: (val: number | null, units: UnitSystem) => string,
  units: UnitSystem
): { text: string; confidence: SpecConfidence; isEstimated: boolean } {
  const text = formatter(spec.value, units);
  const isEstimated = spec.value !== null && spec.meta.confidence !== 'official';
  return {
    text,
    confidence: spec.meta.confidence,
    isEstimated,
  };
}

export function confidenceBadgeLabel(confidence: SpecConfidence): string {
  switch (confidence) {
    case 'official':
      return 'Official';
    case 'derived':
      return 'Derived';
    case 'estimated':
      return 'Estimated';
    case 'user':
      return 'User';
  }
}
