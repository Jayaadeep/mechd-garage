import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Flame,
  Paintbrush,
  PencilRuler,
  Wind,
} from 'lucide-react';
import { MechDWordmark } from '../brand';
import { HeroStageCanvas, type HeroStageMode } from '../components/canvas/HeroStageCanvas';
import { Badge, Button, Card } from '../components/ui';
import { getCatalogManifest } from '../catalog/catalogClient';
import type { CatalogManifest } from '../catalog/schemas';
import { useAuthStore } from '../store/useAuthStore';

const STORY_SECTIONS: {
  id: HeroStageMode;
  eyebrow: string;
  title: string;
  desc: string;
  accent: 'plasma' | 'ember';
  icon: typeof PencilRuler;
}[] = [
  {
    id: 'sketch',
    eyebrow: '01 · Sketch CAD',
    title: 'Draft with blueprint clarity',
    desc: 'Shape bore, stroke, V-angle, nose wedge, cabin rake, and wing angle directly on crisp orthographic ink lines with real-time dimensional callouts.',
    accent: 'plasma',
    icon: PencilRuler,
  },
  {
    id: 'paint',
    eyebrow: '02 · Paint & Livery',
    title: 'Finish every composite surface',
    desc: 'Apply clearcoated metallic paint, satin matte, brushed billet alloy, and woven carbon fiber across individual chassis and engine zones.',
    accent: 'ember',
    icon: Paintbrush,
  },
  {
    id: 'dyno',
    eyebrow: '03 · Power Unit Dyno',
    title: 'Watch kinematics & combustion live',
    desc: 'Run slider-crank pistons, 0.5× camshafts, glowing exhaust headers, and synthesized firing-order acoustics against a live Torque & HP curve.',
    accent: 'ember',
    icon: Flame,
  },
  {
    id: 'aero',
    eyebrow: '04 · 300 km/h Aero Tunnel',
    title: 'Validate drag, balance & top speed',
    desc: 'Stream particles over your sculpted profile, inspect surface pressure (Cp), and test whether your gearing and power unit break 300 km/h.',
    accent: 'plasma',
    icon: Wind,
  },
];

function AnimatedCounter({
  target,
  suffix = '',
  decimals = 0,
}: {
  target: number;
  suffix?: string;
  decimals?: number;
}) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const duration = 950;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return (
    <span className="font-mono tabular-nums">
      {val.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export function LandingPage() {
  const [activeStage, setActiveStage] = useState<HeroStageMode>('hero');
  const [manifest, setManifest] = useState<CatalogManifest | null>(null);
  const session = useAuthStore((s) => s.session);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    getCatalogManifest()
      .then((m) => {
        if (active) setManifest(m);
      })
      .catch(() => {
        // Manifest optional on landing if offline before seed
      });
    return () => {
      active = false;
    };
  }, []);

  // Scroll-driven stage morphing across Hero -> Sketch -> Paint -> Dyno -> Aero
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const vh = window.innerHeight || 800;
      if (y < vh * 0.55) setActiveStage('hero');
      else if (y < vh * 1.45) setActiveStage('sketch');
      else if (y < vh * 2.35) setActiveStage('paint');
      else if (y < vh * 3.25) setActiveStage('dyno');
      else setActiveStage('aero');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleStart = () => {
    if (session) {
      navigate(session.user.onboardingComplete ? '/dashboard' : '/onboarding');
    } else {
      navigate('/signup');
    }
  };

  return (
    <div
      data-theme={activeStage === 'sketch' ? 'blueprint' : 'forged'}
      className="min-h-screen overflow-x-hidden bg-[var(--mf-void)] text-[var(--mf-text)] transition-colors duration-500"
    >
      {/* Top Navbar */}
      <header className="mf-glass fixed inset-x-0 top-0 z-30 border-x-0 border-t-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
          <Link to="/" className="flex items-center">
            <MechDWordmark showTagline />
          </Link>

          <div className="hidden md:flex items-center gap-5 text-xs font-medium text-[var(--mf-text-muted)]">
            <Link to="/studio/default" className="hover:text-[var(--mf-text)]">Studio</Link>
            <Link to="/catalog/cars" className="hover:text-[var(--mf-text)]">Cars</Link>
            <Link to="/catalog/engines" className="hover:text-[var(--mf-text)]">Engines</Link>
            <Link to="/catalog/models" className="hover:text-[var(--mf-text)]">3D Models</Link>
            <Link to="/lab" className="hover:text-[var(--mf-text)]">Problem Lab</Link>
            <Link to="/credits" className="hover:text-[var(--mf-text)]">Credits</Link>
          </div>

          <div className="flex items-center gap-2.5">
            {session ? (
              <Button variant="ember" size="sm" onClick={() => navigate('/app')}>
                Open App
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                  Log in
                </Button>
                <Button
                  variant="ember"
                  size="sm"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={handleStart}
                >
                  Start building
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Fixed Interactive 3D Stage Background */}
      <div className="fixed inset-0 z-0">
        <HeroStageCanvas stage={activeStage} headlightsOn={activeStage === 'hero'} />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              activeStage === 'sketch'
                ? 'radial-gradient(circle at 65% 45%, transparent 25%, rgba(223,217,212,0.74) 85%)'
                : 'radial-gradient(circle at 65% 45%, transparent 22%, rgba(21,21,20,0.82) 82%)',
          }}
        />
      </div>

      {/* Scrollable Storytelling Foreground */}
      <main className="relative z-10">
        {/* Hero */}
        <section className="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6 pt-20 pb-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-xl space-y-6"
          >
            <Badge tone="ember" dot pulse>
              Forged Light · Browser Mechanical Studio
            </Badge>

            <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
              Sketch an engine. Sculpt the aero.{' '}
              <span className="bg-gradient-to-r from-[#f97316] via-[#f59e0b] to-[#38bdf8] bg-clip-text text-transparent">
                Break 300 km/h.
              </span>
            </h1>

            <p className="text-sm leading-relaxed text-[var(--mf-text-muted)] sm:text-base">
              Built for mechanical engineering students and builders. Design parametric power units and hypercar aerodynamics in real time—zero desktop installs, zero cloud fees.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="ember"
                size="lg"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/studio/default')}
              >
                Enter Studio (Guest)
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={handleStart}
              >
                Create free account
              </Button>
            </div>

            {/* Live Catalog Scope Banner */}
            {manifest && (
              <div className="flex flex-col gap-1.5 rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-2)]/80 px-3.5 py-2.5 font-mono text-xs text-[var(--mf-text-muted)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-[var(--mf-text)]">
                    {manifest.counts.vehiclesTotal.toLocaleString()} vehicles
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{manifest.counts.real3dModelsBundled} bundled 3D models</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--mf-plasma)]">
                    {manifest.counts.vehicleArchetypes} archetypes
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#fb923c]">
                    {manifest.counts.enginesTotal.toLocaleString()} engines
                  </span>
                </div>
                <Link
                  to="/credits"
                  className="shrink-0 whitespace-nowrap text-[11px] underline underline-offset-2 hover:text-[var(--mf-text)]"
                >
                  Sources &amp; Attributions
                </Link>
              </div>
            )}

            {/* Animated Stat Counters */}
            <div className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4">
              <Card padding="sm">
                <div className="text-lg font-semibold text-[var(--mf-text)]">
                  <AnimatedCounter target={120} suffix=" Hz" />
                </div>
                <div className="text-[11px] text-[var(--mf-text-muted)]">Physics Worker</div>
              </Card>
              <Card padding="sm">
                <div className="text-lg font-semibold text-[var(--mf-plasma)]">
                  <AnimatedCounter target={0.21} decimals={2} suffix=" Cd" />
                </div>
                <div className="text-[11px] text-[var(--mf-text-muted)]">Aero Drag Target</div>
              </Card>
              <Card padding="sm">
                <div className="text-lg font-semibold text-[#fb923c]">
                  <AnimatedCounter target={745} suffix=" HP" />
                </div>
                <div className="text-[11px] text-[var(--mf-text-muted)]">Dyno Peak Output</div>
              </Card>
              <Card padding="sm">
                <div className="text-lg font-semibold text-[var(--mf-text)]">
                  <AnimatedCounter target={300} suffix="+ km/h" />
                </div>
                <div className="text-[11px] text-[var(--mf-text-muted)]">Wind Tunnel Sim</div>
              </Card>
            </div>
          </motion.div>
        </section>

        {/* Scroll Storytelling Sections */}
        {STORY_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          return (
            <section
              key={sec.id}
              id={sec.id}
              className="mx-auto flex min-h-[90vh] max-w-7xl items-center px-6 py-16"
            >
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.45 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-md"
              >
                <Card elevated padding="lg" className="space-y-4">
                  <Badge tone={sec.accent}>
                    <Icon className="h-3.5 w-3.5" />
                    <span>{sec.eyebrow}</span>
                  </Badge>
                  <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                    {sec.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--mf-text-muted)]">
                    {sec.desc}
                  </p>
                  <Button
                    variant={sec.accent === 'ember' ? 'ember' : 'plasma'}
                    size="md"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                    onClick={handleStart}
                  >
                    Try {sec.eyebrow.split('·')[1]?.trim()}
                  </Button>
                </Card>
              </motion.div>
            </section>
          );
        })}
        {/* Public Footer */}
        <footer className="border-t border-[var(--mf-border)] bg-[var(--mf-bg-1)]/90 px-6 py-8 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 text-xs text-[var(--mf-text-muted)]">
            <div className="flex items-center gap-3">
              <MechDWordmark size="sm" showTagline />
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link to="/about" className="hover:text-[var(--mf-text)]">About</Link>
              <Link to="/privacy" className="hover:text-[var(--mf-text)]">Privacy</Link>
              <Link to="/terms" className="hover:text-[var(--mf-text)]">Terms</Link>
              <Link to="/credits" className="hover:text-[var(--mf-text)]">Credits</Link>
              <Link to="/help" className="hover:text-[var(--mf-text)]">Help</Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
