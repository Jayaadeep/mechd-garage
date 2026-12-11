import { Component, type ErrorInfo, type ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertOctagon, ArrowLeft, Compass, RefreshCw, Settings, ShieldAlert, WifiOff } from 'lucide-react';
import { BRAND, MechDWordmark } from '../brand';
import { Badge, Button, Card } from '../components/ui';
import { useAuthStore } from '../store/useAuthStore';

export function NotFoundPage() {
  return (
    <div data-theme="forged" className="flex min-h-screen flex-col items-center justify-center bg-[var(--mf-void)] p-6 text-center text-[var(--mf-text)]">
      <div className="mb-6">
        <MechDWordmark showTagline />
      </div>
      <Card elevated padding="lg" className="max-w-md space-y-4">
        <Badge tone="warning">ERROR 404 · STATION NOT FOUND</Badge>
        <h1 className="font-display text-2xl font-bold">This route does not exist in {BRAND.name}</h1>
        <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
          The URL you requested could not be located. Jump back to the landing page, enter the 3D Studio in Guest Mode, or browse the catalog.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Link to="/"><Button variant="ember" size="sm">Home</Button></Link>
          <Link to="/studio/default"><Button variant="plasma" size="sm">Open Studio</Button></Link>
          <Link to="/catalog/cars"><Button variant="secondary" size="sm">Car Catalog</Button></Link>
          <Link to="/lab"><Button variant="ghost" size="sm">Problem Lab</Button></Link>
        </div>
      </Card>
    </div>
  );
}

export function OfflinePage() {
  return (
    <div data-theme="forged" className="flex min-h-screen flex-col items-center justify-center bg-[var(--mf-void)] p-6 text-center text-[var(--mf-text)]">
      <MechDWordmark />
      <Card elevated padding="lg" className="mt-6 max-w-md space-y-4">
        <WifiOff className="mx-auto h-8 w-8 text-amber-400" />
        <h1 className="font-display text-xl font-bold">You are currently offline</h1>
        <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">
          Your cached builds, IndexedDB models, and local catalog shards remain accessible in your browser. Remote cloud auth and Sketchfab streaming will resume once connectivity returns.
        </p>
        <div className="flex justify-center gap-2">
          <Link to="/studio/default"><Button variant="ember" size="sm">Open Offline Studio</Button></Link>
          <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>Retry Connection</Button>
        </div>
      </Card>
    </div>
  );
}

export function OfflineBanner() {
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-500/40 bg-[#222120]/95 px-4 py-1.5 text-xs text-amber-300 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline mode — Studio builds continue saving locally in IndexedDB</span>
    </div>
  );
}

interface BoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends Component<
  { children: ReactNode },
  BoundaryState
> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MechD ErrorBoundary]', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div data-theme="forged" className="flex min-h-screen flex-col items-center justify-center bg-[var(--mf-void)] p-6 text-center text-[var(--mf-text)]">
        <MechDWordmark />
        <Card elevated padding="lg" className="mt-6 max-w-lg space-y-4">
          <AlertOctagon className="mx-auto h-8 w-8 text-red-400" />
          <h1 className="font-display text-xl font-bold">Something interrupted the 3D workspace</h1>
          <p className="text-xs text-[var(--mf-text-muted)]">
            {this.state.error.message || 'An unexpected rendering or state error occurred.'}
          </p>
          <div className="flex justify-center gap-2">
            <Button
              variant="ember"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => {
                this.setState({ error: null });
                window.location.href = '/';
              }}
            >
              Recover &amp; Go Home
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}

export function AppSettingsPage() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);

  return (
    <div data-theme="forged" className="min-h-screen bg-[var(--mf-void)] text-[var(--mf-text)] p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between border-b border-[var(--mf-border)] pb-4">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 text-[var(--mf-plasma)]" />
            <div>
              <h1 className="font-display text-xl font-bold">{BRAND.name} Account Settings</h1>
              <p className="text-xs text-[var(--mf-text-muted)]">
                Profile, security, appearance, data export, and account management
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => navigate('/app')}>
            Back to App
          </Button>
        </div>

        <Card padding="lg" className="space-y-2 text-xs">
          <div className="font-display text-sm font-semibold">Profile Summary</div>
          <div className="text-[var(--mf-text-muted)]">Name: <span className="text-[var(--mf-text)]">{session?.user.name}</span></div>
          <div className="text-[var(--mf-text-muted)]">Email: <span className="text-[var(--mf-text)]">{session?.user.email}</span></div>
          <div className="text-[var(--mf-text-muted)]">Role: <span className="text-[var(--mf-text)]">{session?.user.role}</span></div>
        </Card>

        <Card padding="lg" className="space-y-3 border-red-500/30">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-red-400">
            <ShieldAlert className="h-4 w-4" />
            <span>Session Control</span>
          </div>
          <p className="text-xs text-[var(--mf-text-muted)]">
            Full self-service profile editing, password change, JSON data export, and delete-account workflows ship in Phase C.
          </p>
          <Button
            size="sm"
            variant="danger"
            onClick={async () => {
              await signOut();
              navigate('/');
            }}
          >
            Sign Out
          </Button>
        </Card>
      </div>
    </div>
  );
}

export function AuthRouteStatusPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div data-theme="forged" className="flex min-h-screen flex-col items-center justify-center bg-[var(--mf-void)] p-6 text-center text-[var(--mf-text)]">
      <MechDWordmark showTagline />
      <Card elevated padding="lg" className="mt-6 max-w-md space-y-4">
        <Badge tone="plasma">
          <Compass className="h-3 w-3" /> {BRAND.name} Auth Route Mapped
        </Badge>
        <h1 className="font-display text-xl font-bold">{title}</h1>
        <p className="text-xs leading-relaxed text-[var(--mf-text-muted)]">{description}</p>
        <div className="flex justify-center gap-2">
          <Link to="/login"><Button size="sm" variant="ember">Sign In</Button></Link>
          <Link to="/studio/default"><Button size="sm" variant="secondary">Continue as Guest</Button></Link>
        </div>
      </Card>
    </div>
  );
}
