import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, HelpCircle, Mail, ShieldAlert } from 'lucide-react';
import { BRAND, MechDWordmark } from '../brand';
import { Badge, Button, Card, toast } from '../components/ui';

function PublicPageShell({
  eyebrow,
  title,
  banner,
  children,
}: {
  eyebrow: string;
  title: string;
  banner?: string;
  children: ReactNode;
}) {
  return (
    <div data-theme="forged" className="min-h-screen bg-[var(--mf-void)] text-[var(--mf-text)]">
      <header className="mf-glass sticky top-0 z-30 border-x-0 border-t-0 px-5 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link to="/">
            <MechDWordmark size="sm" />
          </Link>
          <nav className="flex flex-wrap items-center gap-4 text-xs text-[var(--mf-text-muted)]">
            <Link to="/studio/default" className="hover:text-[var(--mf-text)]">Studio</Link>
            <Link to="/catalog/cars" className="hover:text-[var(--mf-text)]">Catalog</Link>
            <Link to="/lab" className="hover:text-[var(--mf-text)]">Lab</Link>
            <Link to="/about" className="hover:text-[var(--mf-text)]">About</Link>
            <Link to="/help" className="hover:text-[var(--mf-text)]">Help</Link>
          </nav>
          <Link to="/app">
            <Button size="sm" variant="ember">Open App</Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--mf-border)] pb-5">
          <div>
            <Badge tone="plasma">{eyebrow}</Badge>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">{title}</h1>
          </div>
          <Link to="/">
            <Button size="sm" variant="secondary" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Home
            </Button>
          </Link>
        </div>

        {banner && (
          <Card padding="sm" className="flex items-center gap-2.5 border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{banner}</span>
          </Card>
        )}

        <div className="space-y-5 text-sm leading-relaxed text-[var(--mf-text-muted)]">
          {children}
        </div>
      </main>

      <footer className="border-t border-[var(--mf-border)] py-6 text-center text-xs text-[var(--mf-text-subtle)]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5">
          <span>{BRAND.name} · {BRAND.tagline}</span>
          <div className="flex flex-wrap gap-4">
            <Link to="/about" className="hover:text-[var(--mf-text)]">About</Link>
            <Link to="/privacy" className="hover:text-[var(--mf-text)]">Privacy</Link>
            <Link to="/terms" className="hover:text-[var(--mf-text)]">Terms</Link>
            <Link to="/credits" className="hover:text-[var(--mf-text)]">Credits</Link>
            <Link to="/help" className="hover:text-[var(--mf-text)]">Help</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function AboutPage() {
  return (
    <PublicPageShell eyebrow="PLATFORM OVERVIEW" title={`About ${BRAND.name}`}>
      <Card padding="lg" className="space-y-3">
        <p>
          <strong className="text-[var(--mf-text)]">{BRAND.name}</strong> ({BRAND.tagline}) is a browser-first 3D mechanical engineering platform built for students, hobbyists, and automotive learners.
        </p>
        <p>
          Inspect the parametric <strong className="text-[var(--mf-text)]">FORGE ARC</strong> hypercar across drafting blueprints, physically based liveries, live 120 Hz Web Worker slider-crank dynamometers, and aerodynamic wind tunnels — or open over 27,374 cataloged vehicle specifications, 343 engines, community 3D models, and engineering problem drills with zero desktop installs.
        </p>
      </Card>
    </PublicPageShell>
  );
}

export function PrivacyPage() {
  return (
    <PublicPageShell
      eyebrow="LEGAL · PRIVACY"
      title="Privacy Policy"
      banner="Draft - have a lawyer review before launch."
    >
      <Card padding="lg" className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[var(--mf-text)]">
          1. Client-First Storage &amp; Minimal Data Collection
        </h2>
        <p>
          Guest sessions in {BRAND.name} store your studio projects, cached vehicle catalogs, and uploaded local CAD meshes strictly inside your browser&apos;s IndexedDB and localStorage on your device. No third-party analytics trackers or advertising cookies are loaded by default.
        </p>
        <h2 className="font-display text-base font-semibold text-[var(--mf-text)]">
          2. Optional Account &amp; Cloud Sync Data
        </h2>
        <p>
          When cloud authentication is enabled at [YOUR_PROVIDER], only account email, display name, onboarding preferences, and synced project snapshots are transmitted over HTTPS. Contact <code className="font-mono text-[var(--mf-text)]">{BRAND.supportEmail}</code> to request export or deletion.
        </p>
      </Card>
    </PublicPageShell>
  );
}

export function TermsPage() {
  return (
    <PublicPageShell
      eyebrow="LEGAL · TERMS OF USE"
      title="Terms of Service"
      banner="Draft - have a lawyer review before launch."
    >
      <Card padding="lg" className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[var(--mf-text)]">
          1. Educational Simulation Disclaimer
        </h2>
        <p className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Physics solvers, drag coefficients, dyno horsepower estimates, and Problem Lab calculations in {BRAND.name} are designed for engineering education only. Never rely on unverified simulator figures for safety-critical automotive, aerospace, or structural certification.
          </span>
        </p>
        <h2 className="font-display text-base font-semibold text-[var(--mf-text)]">
          2. Third-Party Datasets &amp; 3D Models
        </h2>
        <p>
          Catalog specs attribute upstream sources (FuelEconomy.gov, NHTSA vPIC, Wikidata CC0) and mark non-official figures as Estimated. Downloaded Sketchfab assets remain subject to each author&apos;s Creative Commons license.
        </p>
      </Card>
    </PublicPageShell>
  );
}

export function HelpPage() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  return (
    <PublicPageShell eyebrow="SUPPORT & FAQ" title={`${BRAND.name} Help Center`}>
      <div className="grid gap-4 md:grid-cols-2">
        <Card padding="md" className="space-y-2">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--mf-text)]">
            <HelpCircle className="h-4 w-4 text-[var(--mf-plasma)]" />
            <span>Do I need an account to try the 3D Studio?</span>
          </div>
          <p className="text-xs">
            No. Guest Mode lets anyone inspect FORGE ARC, browse all cataloged vehicles and engines, and solve sample Problem Lab drills with automatic local browser saving.
          </p>
        </Card>
        <Card padding="md" className="space-y-2">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--mf-text)]">
            <HelpCircle className="h-4 w-4 text-[#fb923c]" />
            <span>Where are my uploaded .GLB / .STL / .OBJ files stored?</span>
          </div>
          <p className="text-xs">
            Uploaded CAD meshes stay privately in your browser&apos;s IndexedDB and are never uploaded to external servers.
          </p>
        </Card>
      </div>

      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-2 font-display text-base font-semibold text-[var(--mf-text)]">
          <Mail className="h-4 w-4 text-[var(--mf-plasma)]" />
          <span>Send Feedback or Report a Bug</span>
        </div>
        <p className="text-xs">
          Opens your email client addressed cleanly to{' '}
          <code className="font-mono text-[var(--mf-text)]">{BRAND.supportEmail}</code> with zero third-party tracking.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const href = `mailto:${BRAND.supportEmail}?subject=${encodeURIComponent(
              `[${BRAND.name} Feedback] ${subject || 'General Inquiry'}`
            )}&body=${encodeURIComponent(message)}`;
            window.location.href = href;
            toast(`Prepared email to ${BRAND.supportEmail}`, 'info');
          }}
          className="space-y-3"
        >
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Topic (e.g. Dyno curve feedback, Sketchfab import)…"
            className="h-9 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] px-3 text-xs text-[var(--mf-text)]"
          />
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your question or bug…"
            className="w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border)] bg-[var(--mf-bg-1)] p-3 text-xs text-[var(--mf-text)]"
          />
          <Button type="submit" variant="ember" size="sm">
            Compose Feedback Email
          </Button>
        </form>
      </Card>
    </PublicPageShell>
  );
}
