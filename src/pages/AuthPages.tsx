import { type FormEvent, type ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Github,
  Layers,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { HeroStageCanvas } from '../components/canvas/HeroStageCanvas';
import { Badge, Button, Card, toast } from '../components/ui';
import { authService, isSupabaseConfigured } from '../services/authService';
import { useAuthStore } from '../store/useAuthStore';

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-red-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#38bdf8]' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

function AuthSplitShell({
  title,
  subtitle,
  headlightsOn,
  engineRevving,
  children,
}: {
  title: string;
  subtitle: string;
  headlightsOn: boolean;
  engineRevving: boolean;
  children: ReactNode;
}) {
  return (
    <div
      data-theme="forged"
      className="mf-noise grid min-h-screen w-full bg-[var(--mf-void)] text-[var(--mf-text)] lg:grid-cols-2"
    >
      {/* Left Interactive 3D Stage */}
      <div className="relative hidden min-h-[340px] overflow-hidden border-r border-[var(--mf-border)] lg:block">
        <HeroStageCanvas
          stage="hero"
          headlightsOn={headlightsOn}
          engineRevving={engineRevving}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-6">
          <Link to="/" className="pointer-events-auto flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--mf-radius-md)] border border-[#f97316]/40 bg-gradient-to-br from-[#f97316]/25 to-[#38bdf8]/15">
              <Layers className="h-4 w-4 text-[#fb923c]" />
            </div>
            <span className="font-display text-base font-semibold">Mechora</span>
          </Link>
          <Badge tone={isSupabaseConfigured ? 'plasma' : 'neutral'}>
            {isSupabaseConfigured ? 'Cloud Auth' : 'Offline Local Auth'}
          </Badge>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-6">
          <Card padding="md" className="max-w-sm space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium">
              <Badge tone={headlightsOn ? 'plasma' : 'neutral'} dot pulse={headlightsOn}>
                {headlightsOn ? 'Headlights Active' : 'Enter valid email'}
              </Badge>
              <Badge tone={engineRevving ? 'ember' : 'neutral'} dot pulse={engineRevving}>
                {engineRevving ? 'Power Unit Revving' : 'Idle'}
              </Badge>
            </div>
            <p className="text-xs text-[var(--mf-text-muted)]">
              Turntable digital twin responds live as you authenticate into your workshop.
            </p>
          </Card>
        </div>
      </div>

      {/* Right Glass Form */}
      <div className="flex items-center justify-center p-5 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md space-y-5"
        >
          <div className="flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-[var(--mf-radius-sm)] border border-[#f97316]/40 bg-[#f97316]/15">
                <Layers className="h-4 w-4 text-[#fb923c]" />
              </div>
              <span className="font-display text-sm font-semibold">Mechora</span>
            </Link>
            <Badge tone="neutral">{isSupabaseConfigured ? 'Cloud' : 'Local'}</Badge>
          </div>

          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              {title}
            </h1>
            <p className="mt-1 text-sm text-[var(--mf-text-muted)]">{subtitle}</p>
          </div>

          <Card elevated padding="lg" className="space-y-4">
            {children}
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

function SocialAuthButtons({ onSuccess }: { onSuccess: (onboardingDone: boolean) => void }) {
  const signInWithProvider = useAuthStore((s) => s.signInWithProvider);
  const loading = useAuthStore((s) => s.loading);

  const handle = async (provider: 'google' | 'github' | 'demo') => {
    try {
      const session = await signInWithProvider(provider);
      toast(`Signed in as ${session.user.name}`, 'success');
      onSuccess(session.user.onboardingComplete);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-[var(--mf-border)]" />
        <span className="px-3 text-[11px] text-[var(--mf-text-subtle)]">or continue with</span>
        <div className="flex-1 border-t border-[var(--mf-border)]" />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={() => handle('google')}
        >
          <span className="font-semibold">G</span>
          <span>Google</span>
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          leftIcon={<Github className="h-4 w-4" />}
          onClick={() => handle('github')}
        >
          GitHub
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full"
        disabled={loading}
        onClick={() => handle('demo')}
      >
        Continue as Guest Engineer (instant demo)
      </Button>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const signIn = useAuthStore((s) => s.signIn);
  const loading = useAuthStore((s) => s.loading);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwFocused, setPwFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const emailOk = isValidEmail(email);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!emailOk) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    try {
      const session = await signIn(email, password);
      setSuccess(true);
      toast(`Welcome back, ${session.user.name}`, 'success');
      setTimeout(() => {
        navigate(session.user.onboardingComplete ? '/dashboard' : '/onboarding');
      }, 450);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <AuthSplitShell
      title="Welcome back"
      subtitle="Sign in to access your saved engines, liveries, and aero telemetry."
      headlightsOn={emailOk}
      engineRevving={pwFocused}
    >
      {success ? (
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex flex-col items-center gap-2 py-6 text-center"
        >
          <CheckCircle2 className="h-10 w-10 text-emerald-400" />
          <div className="font-display text-base font-semibold">Authenticated</div>
          <p className="text-xs text-[var(--mf-text-muted)]">Entering your workshop…</p>
        </motion.div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="text-xs font-medium text-[var(--mf-text-muted)]">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@university.edu"
              className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-3 text-sm text-[var(--mf-text)] placeholder:text-[var(--mf-text-subtle)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-medium text-[var(--mf-text-muted)]">
                Password
              </label>
              <Link to="/forgot" className="text-xs text-[var(--mf-plasma)] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onFocus={() => setPwFocused(true)}
                onBlur={() => setPwFocused(false)}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] pr-10 pl-3 text-sm text-[var(--mf-text)]"
              />
              <button
                type="button"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw(!showPw)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--mf-text-muted)] hover:text-[var(--mf-text)] cursor-pointer"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-[var(--mf-radius-sm)] border border-red-500/35 bg-red-500/12 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="ember"
            size="lg"
            loading={loading}
            className="w-full"
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Sign in
          </Button>

          <SocialAuthButtons
            onSuccess={(done) => navigate(done ? '/dashboard' : '/onboarding')}
          />

          <p className="pt-1 text-center text-xs text-[var(--mf-text-muted)]">
            New to Mechora?{' '}
            <Link to="/signup" className="font-medium text-[var(--mf-plasma)] hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      )}
    </AuthSplitShell>
  );
}

export function SignupPage() {
  const navigate = useNavigate();
  const signUp = useAuthStore((s) => s.signUp);
  const verifyEmail = useAuthStore((s) => s.verifyEmail);
  const loading = useAuthStore((s) => s.loading);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwFocused, setPwFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'form' | 'verify' | 'done'>('form');
  const [verifyCode, setVerifyCode] = useState('482910');

  const emailOk = isValidEmail(email);
  const strength = getPasswordStrength(password);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter your name (at least 2 characters).');
      return;
    }
    if (!emailOk) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    try {
      await signUp(name, email, password);
      setStep('verify');
      toast('Account created! Verify your email to continue.', 'success');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const onVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await verifyEmail(verifyCode);
      setStep('done');
      toast('Email verified', 'success');
      setTimeout(() => navigate('/onboarding'), 450);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <AuthSplitShell
      title={step === 'verify' ? 'Verify your email' : 'Create your studio account'}
      subtitle={
        step === 'verify'
          ? `Confirm the verification code sent to ${email}`
          : 'Free for students, researchers, and motorsport builders.'
      }
      headlightsOn={emailOk}
      engineRevving={pwFocused}
    >
      {step === 'done' ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-400" />
          <div className="font-display text-base font-semibold">Email Verified</div>
          <p className="text-xs text-[var(--mf-text-muted)]">Launching onboarding…</p>
        </div>
      ) : step === 'verify' ? (
        <form onSubmit={onVerify} className="space-y-4">
          <div className="flex items-center gap-2 rounded-[var(--mf-radius-md)] border border-[#38bdf8]/30 bg-[#38bdf8]/10 p-3 text-xs text-[#bae6fd]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#38bdf8]" />
            <span>Offline mock mode: enter any 4–6 digit code (prefilled for convenience).</span>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="verify-code" className="text-xs font-medium text-[var(--mf-text-muted)]">
              Verification Code
            </label>
            <input
              id="verify-code"
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-3 font-mono text-sm tracking-widest text-[var(--mf-text)]"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-[var(--mf-radius-sm)] border border-red-500/35 bg-red-500/12 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex gap-2">
            <Button type="submit" variant="ember" size="lg" loading={loading} className="flex-1">
              Verify & Continue
            </Button>
            <Button type="button" variant="ghost" size="lg" onClick={() => navigate('/onboarding')}>
              Skip
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="signup-name" className="text-xs font-medium text-[var(--mf-text-muted)]">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Mehta"
              className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-3 text-sm text-[var(--mf-text)] placeholder:text-[var(--mf-text-subtle)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="text-xs font-medium text-[var(--mf-text-muted)]">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@mech.edu"
              className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-3 text-sm text-[var(--mf-text)] placeholder:text-[var(--mf-text-subtle)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-password" className="text-xs font-medium text-[var(--mf-text-muted)]">
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onFocus={() => setPwFocused(true)}
                onBlur={() => setPwFocused(false)}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] pr-10 pl-3 text-sm text-[var(--mf-text)]"
              />
              <button
                type="button"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw(!showPw)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--mf-text-muted)] hover:text-[var(--mf-text)] cursor-pointer"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {password.length > 0 && (
              <div className="space-y-1 pt-0.5">
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((seg) => (
                    <div
                      key={seg}
                      className={`h-1 rounded-full transition-colors ${
                        seg <= strength.score ? strength.color : 'bg-[var(--mf-bg-3)]'
                      }`}
                    />
                  ))}
                </div>
                <div className="text-[11px] text-[var(--mf-text-muted)]">
                  Strength: <strong className="text-[var(--mf-text)]">{strength.label}</strong>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div role="alert" className="rounded-[var(--mf-radius-sm)] border border-red-500/35 bg-red-500/12 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="ember"
            size="lg"
            loading={loading}
            className="w-full"
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Create account
          </Button>

          <SocialAuthButtons
            onSuccess={(done) => navigate(done ? '/dashboard' : '/onboarding')}
          />

          <p className="pt-1 text-center text-xs text-[var(--mf-text-muted)]">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-[var(--mf-plasma)] hover:underline">
              Log in
            </Link>
          </p>
        </form>
      )}
    </AuthSplitShell>
  );
}

export function ForgotPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailOk = isValidEmail(email);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!emailOk) {
      setError('Enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      await authService.requestPasswordReset(email);
      setSent(true);
      toast('Password reset link sent', 'success');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitShell
      title="Reset your password"
      subtitle="Enter your email and we will send a recovery link."
      headlightsOn={emailOk}
      engineRevving={false}
    >
      {sent ? (
        <div className="space-y-4 py-3 text-center">
          <Mail className="mx-auto h-9 w-9 text-[var(--mf-plasma)]" />
          <div className="font-display text-base font-semibold">Check your inbox</div>
          <p className="text-xs text-[var(--mf-text-muted)]">
            If an account exists for <strong>{email}</strong>, a reset link has been dispatched.
          </p>
          <Link to="/login" className="inline-block text-xs font-medium text-[var(--mf-plasma)] hover:underline">
            Return to login
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="text-xs font-medium text-[var(--mf-text-muted)]">
              Account Email
            </label>
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@university.edu"
              className="h-10 w-full rounded-[var(--mf-radius-md)] border border-[var(--mf-border-strong)] bg-[var(--mf-bg-1)] px-3 text-sm text-[var(--mf-text)]"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-[var(--mf-radius-sm)] border border-red-500/35 bg-red-500/12 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <Button type="submit" variant="plasma" size="lg" loading={loading} className="w-full">
            Send recovery link
          </Button>

          <p className="text-center text-xs text-[var(--mf-text-muted)]">
            Remembered your password?{' '}
            <Link to="/login" className="text-[var(--mf-plasma)] hover:underline">
              Back to login
            </Link>
          </p>
        </form>
      )}
    </AuthSplitShell>
  );
}
