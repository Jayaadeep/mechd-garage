import { Suspense, lazy, type ReactNode, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { BRAND } from './brand';
import { ForgotPage, LoginPage, SignupPage } from './pages/AuthPages';
import { LandingPage } from './pages/LandingPage';
import {
  AppErrorBoundary,
  AuthRouteStatusPage,
  NotFoundPage,
  OfflineBanner,
  OfflinePage,
} from './pages/SystemPages';
import { useAuthStore } from './store/useAuthStore';

// Lazy-loaded heavy routes to keep auth & landing bundle slim
const App = lazy(() => import('./App'));
const CarCatalogPage = lazy(() =>
  import('./pages/CarCatalogPage').then((m) => ({ default: m.CarCatalogPage }))
);
const EngineCatalogPage = lazy(() =>
  import('./pages/EngineCatalogPage').then((m) => ({ default: m.EngineCatalogPage }))
);
const ModelsCatalogPage = lazy(() =>
  import('./pages/ModelsCatalogPage').then((m) => ({ default: m.ModelsCatalogPage }))
);
const CreditsPage = lazy(() =>
  import('./pages/CreditsPage').then((m) => ({ default: m.CreditsPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const LabSamplePage = lazy(() =>
  import('./pages/LabSamplePage').then((m) => ({ default: m.LabSamplePage }))
);
const AboutPage = lazy(() =>
  import('./pages/PublicInfoPages').then((m) => ({ default: m.AboutPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/PublicInfoPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/PublicInfoPages').then((m) => ({ default: m.TermsPage }))
);
const HelpPage = lazy(() =>
  import('./pages/PublicInfoPages').then((m) => ({ default: m.HelpPage }))
);
const AppSettingsPage = lazy(() =>
  import('./pages/SystemPages').then((m) => ({ default: m.AppSettingsPage }))
);

/**
 * Protects account-only routes and preserves validated same-origin `returnTo` query target.
 */
function ProtectedRoute({ children }: { children: ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const initialized = useAuthStore((s) => s.initialized);
  const location = useLocation();

  if (!initialized) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#151514] text-sm text-[#b0aba5]">
        Loading {BRAND.name}…
      </div>
    );
  }

  if (!session) {
    const returnTo = encodeURIComponent(
      `${location.pathname}${location.search}${location.hash}`
    );
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  return <>{children}</>;
}

export function RouterApp() {
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <OfflineBanner />
        <Suspense
          fallback={
            <div className="flex h-screen w-screen items-center justify-center bg-[#151514] font-mono text-xs text-[#b0aba5]">
              Loading {BRAND.name}…
            </div>
          }
        >
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/catalog" element={<Navigate to="/catalog/cars" replace />} />
            <Route path="/catalog/cars" element={<CarCatalogPage />} />
            <Route path="/catalog/engines" element={<EngineCatalogPage />} />
            <Route path="/catalog/models" element={<ModelsCatalogPage />} />
            <Route path="/lab" element={<LabSamplePage />} />
            <Route path="/credits" element={<CreditsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/offline" element={<OfflinePage />} />

            {/* Auth Routes */}
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot" element={<ForgotPage />} />
            <Route
              path="/reset"
              element={
                <AuthRouteStatusPage
                  title="Reset Password"
                  description="Password reset token validation and strength-checked update flow will complete in Phase C."
                />
              }
            />
            <Route
              path="/verify-email"
              element={
                <AuthRouteStatusPage
                  title="Verify Your Email"
                  description="Email verification resend cooldown and focus auto-detection will complete in Phase C."
                />
              }
            />
            <Route
              path="/auth/callback"
              element={
                <AuthRouteStatusPage
                  title="Completing OAuth Sign-In"
                  description="CSRF state verification and same-origin returnTo redirect will complete in Phase C."
                />
              }
            />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />

            {/* App Routes: Studio allows Guest Mode (IndexedDB local); Account routes require login */}
            <Route path="/studio/:id" element={<App />} />
            <Route path="/studio" element={<Navigate to="/studio/default" replace />} />

            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/projects"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/lab/progress"
              element={
                <ProtectedRoute>
                  <LabSamplePage isProgressView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/settings"
              element={
                <ProtectedRoute>
                  <AppSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Compatibility alias */}
            <Route path="/dashboard" element={<Navigate to="/app" replace />} />

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
