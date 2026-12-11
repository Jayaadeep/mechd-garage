import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Cpu,
  Flame,
  GraduationCap,
  Layers,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { BRAND } from '../brand';
import { Badge, Button, Card, toast } from '../components/ui';
import type {
  EngineerRole,
  StarterPreset,
  ThemeAccent,
} from '../services/authService';
import { createProjectFromTemplate } from '../services/projectStore';
import { useAuthStore } from '../store/useAuthStore';
import { useStudioStore } from '../store/useStudioStore';

const ROLES: { id: EngineerRole; title: string; desc: string; icon: typeof GraduationCap }[] = [
  {
    id: 'student',
    title: 'Engineering Student',
    desc: 'Learn thermodynamics, gearing, and aerodynamics with live feedback.',
    icon: GraduationCap,
  },
  {
    id: 'hobbyist',
    title: 'Automotive Builder',
    desc: 'Experiment with custom engines, liveries, and 300 km/h aero shapes.',
    icon: Wrench,
  },
  {
    id: 'pro',
    title: 'Motorsport / CAD Pro',
    desc: 'Rapidly iterate baseline powertrain and drag-to-downforce targets.',
    icon: Cpu,
  },
];

const PRESETS: { id: StarterPreset; title: string; meta: string }[] = [
  {
    id: 'aero300',
    title: '300 km/h Aero Concept',
    meta: '4.36L Twin-Turbo V8 · 745 HP · Low-drag fastback',
  },
  {
    id: 'trackV8',
    title: 'High-Downforce Track V8',
    meta: '4.40L Naturally Aspirated V8 · 9000 RPM · High wing AOA',
  },
  {
    id: 'ecoInline4',
    title: 'Eco Streamliner',
    meta: '2.00L Turbo Inline-4 · Lightweight 1120 kg chassis',
  },
];

const ACCENTS: { id: ThemeAccent; title: string; swatch: string; desc: string }[] = [
  { id: 'ember', title: 'Ember Forge', swatch: 'bg-[#f97316]', desc: 'Warm molten orange highlights' },
  { id: 'plasma', title: 'Plasma Aero', swatch: 'bg-[#38bdf8]', desc: 'Crisp aerodynamic cyan highlights' },
  { id: 'graphite', title: 'Graphite Mono', swatch: 'bg-slate-200', desc: 'Minimal monochrome studio contrast' },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const updatePreferences = useAuthStore((s) => s.updatePreferences);
  const applyPreset = useStudioStore((s) => s.applyPreset);

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [role, setRole] = useState<EngineerRole>('student');
  const [preset, setPreset] = useState<StarterPreset>('aero300');
  const [accent, setAccent] = useState<ThemeAccent>('ember');
  const [saving, setSaving] = useState(false);

  const finish = async () => {
    setSaving(true);
    try {
      const session = await updatePreferences({
        role,
        starterPreset: preset,
        accent,
        onboardingComplete: true,
      });
      applyPreset(preset);
      const tplId =
        preset === 'trackV8'
          ? 'hill_climb'
          : preset === 'ecoInline4'
            ? 'blank'
            : 'track_hypercar';
      await createProjectFromTemplate(session.user.id, tplId, 'My Starter Build');
      toast('Workspace calibrated!', 'success');
      navigate('/dashboard');
    } finally {
      setSaving(false);
    }
  };

  const skip = async () => {
    await updatePreferences({ onboardingComplete: true });
    navigate('/dashboard');
  };

  return (
    <div
      data-theme="forged"
      className="mf-noise flex min-h-screen w-full items-center justify-center bg-[var(--mf-void)] p-6 text-[var(--mf-text)]"
    >
      <div className="w-full max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--mf-radius-md)] border border-[#f97316]/40 bg-[#f97316]/15">
              <Layers className="h-4 w-4 text-[#fb923c]" />
            </div>
            <span className="font-display text-sm font-semibold">Workspace Setup</span>
          </div>
          <Button variant="ghost" size="sm" onClick={skip}>
            Skip setup
          </Button>
        </div>

        {/* Step Progress Dots */}
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors duration-300 ${
                idx <= step ? 'bg-[#f97316]' : 'bg-[var(--mf-bg-3)]'
              }`}
            />
          ))}
        </div>

        <Card elevated padding="lg" className="min-h-[340px] overflow-hidden">
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div
                key="step-0"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                <div>
                  <Badge tone="ember">Step 1 of 3</Badge>
                  <h1 className="mt-2 font-display text-2xl font-semibold">
                    How will you use {BRAND.name}?
                  </h1>
                </div>
                <div className="space-y-2.5">
                  {ROLES.map((r) => {
                    const Icon = r.icon;
                    const active = role === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRole(r.id)}
                        className={`flex w-full items-start gap-3 rounded-[var(--mf-radius-md)] border p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#f97316] bg-[#f97316]/12'
                            : 'border-[var(--mf-border)] bg-[var(--mf-bg-1)] hover:border-[var(--mf-border-strong)]'
                        }`}
                      >
                        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#fb923c]" />
                        <div>
                          <div className="text-sm font-semibold">{r.title}</div>
                          <div className="text-xs text-[var(--mf-text-muted)]">{r.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                <div>
                  <Badge tone="plasma">Step 2 of 3</Badge>
                  <h1 className="mt-2 font-display text-2xl font-semibold">
                    Choose a starter configuration
                  </h1>
                </div>
                <div className="space-y-2.5">
                  {PRESETS.map((p) => {
                    const active = preset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPreset(p.id)}
                        className={`flex w-full items-start gap-3 rounded-[var(--mf-radius-md)] border p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#38bdf8] bg-[#38bdf8]/12'
                            : 'border-[var(--mf-border)] bg-[var(--mf-bg-1)] hover:border-[var(--mf-border-strong)]'
                        }`}
                      >
                        <Flame className="mt-0.5 h-5 w-5 shrink-0 text-[#38bdf8]" />
                        <div>
                          <div className="text-sm font-semibold">{p.title}</div>
                          <div className="font-mono text-xs text-[var(--mf-text-muted)]">{p.meta}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                <div>
                  <Badge tone="ember">Step 3 of 3</Badge>
                  <h1 className="mt-2 font-display text-2xl font-semibold">
                    Pick your studio accent
                  </h1>
                </div>
                <div className="space-y-2.5">
                  {ACCENTS.map((a) => {
                    const active = accent === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setAccent(a.id)}
                        className={`flex w-full items-center gap-3 rounded-[var(--mf-radius-md)] border p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--mf-text)] bg-[var(--mf-bg-3)]'
                            : 'border-[var(--mf-border)] bg-[var(--mf-bg-1)] hover:border-[var(--mf-border-strong)]'
                        }`}
                      >
                        <span className={`h-6 w-6 shrink-0 rounded-full ${a.swatch}`} />
                        <div>
                          <div className="text-sm font-semibold">{a.title}</div>
                          <div className="text-xs text-[var(--mf-text-muted)]">{a.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-6 flex items-center justify-between border-t border-[var(--mf-border)] pt-4">
            <Button
              variant="ghost"
              disabled={step === 0}
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : s))}
            >
              Back
            </Button>

            {step < 2 ? (
              <Button
                variant="ember"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => setStep((s) => ((s + 1) as 0 | 1 | 2))}
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="ember"
                loading={saving}
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={finish}
              >
                Launch Studio
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
