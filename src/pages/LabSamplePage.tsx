import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, CheckCircle2, Flame, Layers, Wind, XCircle } from 'lucide-react';
import { BRAND, MechDWordmark } from '../brand';
import { Badge, Button, Card } from '../components/ui';

interface SampleProblem {
  id: string;
  subject: string;
  title: string;
  prompt: string;
  expected: number;
  unit: string;
  tolerancePct: number;
  hint: string;
  studioLink: string;
}

const SAMPLE_PROBLEMS: SampleProblem[] = [
  {
    id: 'prob-otto',
    subject: 'IC Engines · Thermodynamics',
    title: 'Otto Cycle Ideal Efficiency',
    prompt: 'A spark-ignition 4-stroke engine operates with compression ratio r = 10 and γ = 1.4. Calculate the ideal Otto cycle thermal efficiency (%) to 1 decimal place.',
    expected: 60.2,
    unit: '%',
    tolerancePct: 2,
    hint: 'Use η = (1 - 1 / r^(γ - 1)) × 100.',
    studioLink: '/studio/default?mode=dyno',
  },
  {
    id: 'prob-aero',
    subject: 'Vehicle Aerodynamics',
    title: '300 km/h Aerodynamic Drag Power',
    prompt: 'A hypercar runs at v = 83.33 m/s (300 km/h) in ρ = 1.225 kg/m³ air with Cd = 0.22 and frontal area Af = 1.50 m². Find aerodynamic drag force (N).',
    expected: 1404,
    unit: 'N',
    tolerancePct: 3,
    hint: 'Use Fd = 0.5 × ρ × Cd × Af × v².',
    studioLink: '/studio/default?mode=windtunnel',
  },
  {
    id: 'prob-crank',
    subject: 'Machine Design · Strength of Materials',
    title: 'Solid Shaft Max Torsional Shear',
    prompt: 'A 40 mm diameter solid drive shaft transmits T = 400 N·m of torque. Calculate maximum surface shear stress τ (MPa).',
    expected: 31.8,
    unit: 'MPa',
    tolerancePct: 3,
    hint: 'Use τ = 16T / (π d³) in meters, then divide by 10⁶.',
    studioLink: '/studio/default?mode=sketch',
  },
];

export function LabSamplePage({ isProgressView = false }: { isProgressView?: boolean }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [showHint, setShowHint] = useState<Record<string, boolean>>({});

  return (
    <div data-theme="forged" className="min-h-screen bg-[var(--mf-void)] text-[var(--mf-text)]">
      <header className="mf-glass sticky top-0 z-30 border-x-0 border-t-0 px-5 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link to="/">
            <MechDWordmark size="sm" />
          </Link>
          <div className="flex items-center gap-2 text-xs">
            <Link to="/studio/default"><Button size="sm" variant="ghost">Studio</Button></Link>
            <Link to="/catalog/cars"><Button size="sm" variant="ghost">Catalog</Button></Link>
            <Link to="/app"><Button size="sm" variant="ember">Dashboard</Button></Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-5 py-9">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--mf-border)] pb-5">
          <div>
            <Badge tone="plasma" dot>
              {isProgressView ? 'SAVED PROBLEM PROGRESS' : `${BRAND.name} PROBLEM LAB · OPEN SAMPLE DRILLS`}
            </Badge>
            <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
              {isProgressView ? 'My Lab Progress & Bookmarks' : 'Engineering Problem Lab'}
            </h1>
            <p className="mt-1 text-xs text-[var(--mf-text-muted)]">
              Try sample engineering problems grounded directly in our simulation formulas and launch them inside the 3D Studio.
            </p>
          </div>
          <Link to="/">
            <Button size="sm" variant="secondary" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Home
            </Button>
          </Link>
        </div>

        <div className="grid gap-4">
          {SAMPLE_PROBLEMS.map((p) => {
            const val = Number(answers[p.id]);
            const isChecked = Boolean(checked[p.id]);
            const isCorrect =
              isChecked &&
              Number.isFinite(val) &&
              Math.abs(val - p.expected) <= (p.expected * p.tolerancePct) / 100;

            return (
              <Card key={p.id} padding="lg" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="ember">{p.subject}</Badge>
                  <Link to={p.studioLink}>
                    <Button size="sm" variant="plasma" rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}>
                      Show in 3D
                    </Button>
                  </Link>
                </div>
                <h2 className="font-display text-base font-bold">{p.title}</h2>
                <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">{p.prompt}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="number"
                    step="any"
                    value={answers[p.id] ?? ''}
                    onChange={(e) => {
                      setAnswers((prev) => ({ ...prev, [p.id]: e.target.value }));
                      setChecked((prev) => ({ ...prev, [p.id]: false }));
                    }}
                    placeholder={`Answer (${p.unit})`}
                    className="h-8 w-40 rounded-[var(--mf-radius-sm)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-2.5 font-mono text-xs text-[var(--mf-text)]"
                  />
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setChecked((prev) => ({ ...prev, [p.id]: true }))}
                  >
                    Check Answer
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowHint((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                  >
                    {showHint[p.id] ? 'Hide Hint' : 'Show Hint'}
                  </Button>
                </div>

                {showHint[p.id] && (
                  <div className="rounded bg-[var(--mf-bg-1)] px-3 py-2 font-mono text-[11px] text-[var(--mf-plasma)]">
                    Hint: {p.hint}
                  </div>
                )}

                {isChecked && (
                  <div className="flex items-center gap-2 text-xs">
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span className="text-emerald-300">
                          Verified! Exact reference answer: {p.expected} {p.unit}.
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4 text-rose-400" />
                        <span className="text-rose-300">
                          Check your units and try again (target: {p.unit}).
                        </span>
                      </>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <Card padding="md" className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--mf-text-muted)]">
          <div className="flex items-center gap-3">
            <Flame className="h-4 w-4 text-[#fb923c]" />
            <Wind className="h-4 w-4 text-[var(--mf-plasma)]" />
            <Layers className="h-4 w-4 text-[var(--mf-text)]" />
            <span>Every calculation uses the exact same deterministic solver running inside Studio.</span>
          </div>
          <Link to="/studio/default">
            <Button size="sm" variant="ember">Open Studio Sandbox</Button>
          </Link>
        </Card>
      </main>
    </div>
  );
}
