import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, GitCompare } from 'lucide-react';
import {
  PROJECT_TEMPLATES,
  type ProjectRecord,
  listProjects,
} from '../../services/projectStore';
import { computeAeroMetrics } from '../../simulation/aeroSolver';
import { computeEnginePerformance } from '../../simulation/engineMath';
import { useAuthStore } from '../../store/useAuthStore';
import { useStudioStore } from '../../store/useStudioStore';
import { Badge, Button, Card, Modal, toast } from '../ui';

interface CompareCandidate {
  id: string;
  name: string;
  engine: ProjectRecord['engine'];
  vehicle: ProjectRecord['vehicle'];
  paint: ProjectRecord['paint'];
}

export function CompareModal() {
  const open = useStudioStore((s) => s.compareOpen);
  const setShellState = useStudioStore((s) => s.setShellState);
  const projectName = useStudioStore((s) => s.projectName);
  const engineA = useStudioStore((s) => s.engine);
  const vehicleA = useStudioStore((s) => s.vehicle);
  const loadProjectSnapshot = useStudioStore((s) => s.loadProjectSnapshot);
  const projectId = useStudioStore((s) => s.projectId);
  const userId = useAuthStore((s) => s.session?.user.id ?? 'guest');

  const [candidates, setCandidates] = useState<CompareCandidate[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    void listProjects(userId).then((saved) => {
      const fromDb: CompareCandidate[] = saved
        .filter((p) => p.id !== projectId)
        .map((p) => ({
          id: p.id,
          name: `Saved: ${p.name}`,
          engine: p.engine,
          vehicle: p.vehicle,
          paint: p.paint,
        }));
      const fromTpl: CompareCandidate[] = PROJECT_TEMPLATES.map((t) => ({
        id: `tpl_${t.id}`,
        name: `Template: ${t.name}`,
        engine: t.engine,
        vehicle: t.vehicle,
        paint: t.paint,
      }));
      const combined = [...fromDb, ...fromTpl];
      setCandidates(combined);
      if (combined.length > 0 && !combined.some((c) => c.id === selectedId)) {
        setSelectedId(combined[0].id);
      }
    });
  }, [open, userId, projectId, selectedId]);

  const designB = useMemo(
    () => candidates.find((c) => c.id === selectedId) ?? candidates[0],
    [candidates, selectedId]
  );

  const metricsA = useMemo(() => {
    const perf = computeEnginePerformance(engineA);
    const aero = computeAeroMetrics(vehicleA, engineA.redlineRpm);
    return { perf, aero };
  }, [engineA, vehicleA]);

  const metricsB = useMemo(() => {
    if (!designB) return null;
    const perf = computeEnginePerformance(designB.engine);
    const aero = computeAeroMetrics(designB.vehicle, designB.engine.redlineRpm);
    return { perf, aero };
  }, [designB]);

  const rows = useMemo(() => {
    if (!metricsB) return [];
    const fmtDelta = (val: number, unit: string, higherIsBetter = true, digits = 0) => {
      const sign = val > 0 ? '+' : '';
      const good = higherIsBetter ? val > 0 : val < 0;
      const neutral = Math.abs(val) < 0.001;
      return {
        text: `${sign}${val.toFixed(digits)}${unit}`,
        tone: neutral ? ('neutral' as const) : good ? ('success' as const) : ('warning' as const),
      };
    };

    return [
      {
        label: 'Peak Power',
        a: `${Math.round(metricsA.perf.peakPowerHp)} HP`,
        b: `${Math.round(metricsB.perf.peakPowerHp)} HP`,
        delta: fmtDelta(metricsB.perf.peakPowerHp - metricsA.perf.peakPowerHp, ' HP', true),
      },
      {
        label: 'Peak Torque',
        a: `${Math.round(metricsA.perf.peakTorqueNm)} Nm`,
        b: `${Math.round(metricsB.perf.peakTorqueNm)} Nm`,
        delta: fmtDelta(metricsB.perf.peakTorqueNm - metricsA.perf.peakTorqueNm, ' Nm', true),
      },
      {
        label: 'Drag Coeff (Cd)',
        a: metricsA.aero.cd.toFixed(3),
        b: metricsB.aero.cd.toFixed(3),
        delta: fmtDelta(metricsB.aero.cd - metricsA.aero.cd, '', false, 3),
      },
      {
        label: 'Frontal Area (Af)',
        a: `${metricsA.aero.frontalAreaM2.toFixed(2)} m²`,
        b: `${metricsB.aero.frontalAreaM2.toFixed(2)} m²`,
        delta: fmtDelta(metricsB.aero.frontalAreaM2 - metricsA.aero.frontalAreaM2, ' m²', false, 2),
      },
      {
        label: 'Aero Efficiency (L/D)',
        a: metricsA.aero.ldRatio.toFixed(2),
        b: metricsB.aero.ldRatio.toFixed(2),
        delta: fmtDelta(metricsB.aero.ldRatio - metricsA.aero.ldRatio, '', true, 2),
      },
      {
        label: `Power Req @ ${vehicleA.targetSpeedKmh}`,
        a: `${Math.round(metricsA.aero.powerRequiredAtTargetHp)} HP`,
        b: `${Math.round(metricsB.aero.powerRequiredAtTargetHp)} HP`,
        delta: fmtDelta(
          metricsB.aero.powerRequiredAtTargetHp - metricsA.aero.powerRequiredAtTargetHp,
          ' HP',
          false
        ),
      },
      {
        label: 'Gear Top Speed',
        a: `${Math.round(metricsA.aero.maxGearSpeedKmh)} km/h`,
        b: `${Math.round(metricsB.aero.maxGearSpeedKmh)} km/h`,
        delta: fmtDelta(
          metricsB.aero.maxGearSpeedKmh - metricsA.aero.maxGearSpeedKmh,
          ' km/h',
          true
        ),
      },
    ];
  }, [metricsA, metricsB, vehicleA.targetSpeedKmh]);

  return (
    <Modal
      open={open}
      onClose={() => setShellState({ compareOpen: false })}
      title="A / B Design Comparison"
      subtitle="Compare your active configuration against another build or starter template."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Card padding="sm" className="space-y-1">
            <Badge tone="ember">Design A (Current)</Badge>
            <div className="font-display text-sm font-semibold">{projectName}</div>
            <div className="font-mono text-[11px] text-[var(--mf-text-muted)]">
              {metricsA.perf.displacementL.toFixed(2)}L {engineA.layout.toUpperCase()} · {vehicleA.chassisMassKg} kg
            </div>
          </Card>

          <Card padding="sm" className="space-y-1.5">
            <Badge tone="plasma">Design B (Baseline)</Badge>
            <select
              aria-label="Select baseline design B"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="h-8 w-full rounded-[var(--mf-radius-sm)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-2 text-xs font-medium text-[var(--mf-text)] cursor-pointer"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Card>
        </div>

        <div className="overflow-hidden rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--mf-border)] bg-[var(--mf-bg-2)] text-[11px] text-[var(--mf-text-subtle)]">
              <tr>
                <th className="px-3 py-2 font-medium">Metric</th>
                <th className="px-3 py-2 font-medium">Design A</th>
                <th className="px-3 py-2 font-medium">Design B</th>
                <th className="px-3 py-2 font-medium text-right">Delta (B − A)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--mf-border)] font-mono">
              {rows.map((r) => (
                <tr key={r.label}>
                  <td className="px-3 py-2 font-sans font-medium text-[var(--mf-text-muted)]">
                    {r.label}
                  </td>
                  <td className="px-3 py-2 text-[var(--mf-text)]">{r.a}</td>
                  <td className="px-3 py-2 text-[var(--mf-text)]">{r.b}</td>
                  <td className="px-3 py-2 text-right">
                    <Badge tone={r.delta.tone}>{r.delta.text}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5 text-xs text-[var(--mf-text-muted)]">
            <GitCompare className="h-3.5 w-3.5 text-[var(--mf-plasma)]" />
            <span>Green delta indicates a B improvement over A</span>
          </div>
          {designB && (
            <Button
              variant="plasma"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              onClick={() => {
                loadProjectSnapshot({
                  id: projectId ?? 'default',
                  name: projectName,
                  engine: structuredClone(designB.engine),
                  vehicle: structuredClone(designB.vehicle),
                  paint: structuredClone(designB.paint),
                });
                setShellState({ compareOpen: false });
                toast(`Loaded ${designB.name} into studio`, 'success');
              }}
            >
              Apply B to Studio
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
