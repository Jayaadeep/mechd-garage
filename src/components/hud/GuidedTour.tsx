import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { BRAND } from '../../brand';
import { useStudioStore } from '../../store/useStudioStore';
import { Badge, Button, Card, Kbd } from '../ui';

const TOUR_KEY = BRAND.storageKeys.tourDismissed;

const STEPS = [
  {
    title: '1. Switch Engineering Modes',
    body: 'Move seamlessly from Blueprint Sketch CAD to PBR Paint & Livery, live Engine Dyno, and the 300 km/h Wind Tunnel.',
    alignClass: 'items-start justify-center pt-16',
  },
  {
    title: '2. Sculpt Power Unit & Aero',
    body: 'Use the left Builder dock to adjust bore, stroke, boost, nose wedge, ride height, and rear wing angle—or collapse it anytime with [.',
    alignClass: 'items-start justify-start pt-20 pl-6',
  },
  {
    title: '3. Live 120Hz Telemetry & CoP',
    body: 'Track real-time velocity, drag, Center of Pressure balance, and engineering checks in the right Telemetry dock (toggle with ]).',
    alignClass: 'items-start justify-end pt-20 pr-6',
  },
  {
    title: '4. Quick Command Palette & Compare',
    body: 'Press Cmd/Ctrl+K to jump anywhere, ? for shortcuts, or click Compare to benchmark two designs side by side.',
    alignClass: 'items-end justify-center pb-20',
  },
];

export function GuidedTour() {
  const open = useStudioStore((s) => s.tourOpen);
  const setShellState = useStudioStore((s) => s.setShellState);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(TOUR_KEY)) {
        const t = setTimeout(() => setShellState({ tourOpen: true }), 900);
        return () => clearTimeout(t);
      }
    } catch {
      // Ignore storage failures
    }
  }, [setShellState]);

  const closeTour = () => {
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      // Ignore
    }
    setStep(0);
    setShellState({ tourOpen: false });
  };

  const current = STEPS[step];

  return (
    <AnimatePresence>
      {open && (
        <div
          className={`pointer-events-none fixed inset-0 z-[70] flex p-4 ${current.alignClass}`}
        >
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto w-[min(92vw,360px)]"
          >
            <Card elevated padding="md" className="space-y-3 border-[var(--mf-plasma)]/45">
              <div className="flex items-start justify-between gap-2">
                <Badge tone="plasma">
                  <Sparkles className="h-3 w-3" />
                  <span>Studio Tour · {step + 1}/{STEPS.length}</span>
                </Badge>
                <button
                  type="button"
                  onClick={closeTour}
                  aria-label="Skip guided tour"
                  className="rounded p-1 text-[var(--mf-text-muted)] hover:text-[var(--mf-text)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-sm font-semibold">{current.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
                  {current.body}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--mf-border)] pt-2.5">
                <div className="flex items-center gap-1 text-[11px] text-[var(--mf-text-subtle)]">
                  <Kbd>⌘K</Kbd>
                  <span>Command palette</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" size="sm" onClick={closeTour}>
                    Skip
                  </Button>
                  {step < STEPS.length - 1 ? (
                    <Button
                      variant="plasma"
                      size="sm"
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                      onClick={() => setStep((s) => s + 1)}
                    >
                      Next
                    </Button>
                  ) : (
                    <Button variant="ember" size="sm" onClick={closeTour}>
                      Finish
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
