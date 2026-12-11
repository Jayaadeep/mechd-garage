import { BRAND } from '../brand';

export type EngineerRole = 'student' | 'hobbyist' | 'pro';
export type ThemeAccent = 'ember' | 'plasma' | 'graphite';
export type StarterPreset = 'aero300' | 'trackV8' | 'ecoInline4';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  role: EngineerRole;
  accent: ThemeAccent;
  starterPreset: StarterPreset;
  onboardingComplete: boolean;
  provider: 'email' | 'google' | 'github' | 'demo';
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
  expiresAt: number;
}

export interface AuthService {
  getSession(): Promise<AuthSession | null>;
  signIn(email: string, password: string): Promise<AuthSession>;
  signUp(name: string, email: string, password: string): Promise<AuthSession>;
  signInWithProvider(provider: 'google' | 'github' | 'demo'): Promise<AuthSession>;
  requestPasswordReset(email: string): Promise<void>;
  verifyEmail(code: string): Promise<AuthSession>;
  updatePreferences(patch: Partial<Pick<AuthUser, 'role' | 'accent' | 'starterPreset' | 'onboardingComplete'>>): Promise<AuthSession>;
  signOut(): Promise<void>;
}

const SESSION_KEY = BRAND.storageKeys.authSession;
const USERS_KEY = BRAND.storageKeys.authUsers;

interface StoredLocalUser extends AuthUser {
  passwordHash: string;
}

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(16)}`;
}

function readLocalUsers(): StoredLocalUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalUser[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: StoredLocalUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AuthSession;
    if (session.expiresAt < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function saveSession(session: AuthSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function delay(ms = 420) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * LocalStorage fallback auth service when Supabase env vars are not configured.
 */
class LocalMockAuthService implements AuthService {
  async getSession(): Promise<AuthSession | null> {
    return readStoredSession();
  }

  async signIn(email: string, password: string): Promise<AuthSession> {
    await delay(450);
    const normalized = email.trim().toLowerCase();
    const users = readLocalUsers();
    const found = users.find((u) => u.email === normalized);
    if (!found) {
      throw new Error('No account found with that email address.');
    }
    if (found.passwordHash !== simpleHash(password)) {
      throw new Error('Incorrect password. Please try again.');
    }
    const { passwordHash: _, ...user } = found;
    const session: AuthSession = {
      token: `mf_local_${crypto.randomUUID?.() ?? Date.now()}`,
      user,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    saveSession(session);
    return session;
  }

  async signUp(name: string, email: string, password: string): Promise<AuthSession> {
    await delay(500);
    const normalized = email.trim().toLowerCase();
    const users = readLocalUsers();
    if (users.some((u) => u.email === normalized)) {
      throw new Error('An account with this email already exists.');
    }
    const newUser: StoredLocalUser = {
      id: `usr_${Date.now().toString(36)}`,
      email: normalized,
      name: name.trim(),
      emailVerified: false,
      role: 'student',
      accent: 'ember',
      starterPreset: 'aero300',
      onboardingComplete: false,
      provider: 'email',
      createdAt: new Date().toISOString(),
      passwordHash: simpleHash(password),
    };
    writeLocalUsers([...users, newUser]);
    const { passwordHash: _, ...user } = newUser;
    const session: AuthSession = {
      token: `mf_local_${Date.now()}`,
      user,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    saveSession(session);
    return session;
  }

  async signInWithProvider(provider: 'google' | 'github' | 'demo'): Promise<AuthSession> {
    await delay(380);
    const email =
      provider === 'google'
        ? `engineer.google@${BRAND.domain}`
        : provider === 'github'
          ? `engineer.github@${BRAND.domain}`
          : `demo@${BRAND.domain}`;
    const users = readLocalUsers();
    const existing = users.find((u) => u.email === email);
    let user: AuthUser;
    if (existing) {
      const { passwordHash: _, ...clean } = existing;
      user = clean;
    } else {
      const created: StoredLocalUser = {
        id: `usr_${provider}_${Date.now().toString(36)}`,
        email,
        name:
          provider === 'google'
            ? 'Google Engineer'
            : provider === 'github'
              ? 'GitHub Builder'
              : 'Guest Engineer',
        emailVerified: true,
        role: 'student',
        accent: 'plasma',
        starterPreset: 'aero300',
        onboardingComplete: provider === 'demo',
        provider,
        createdAt: new Date().toISOString(),
        passwordHash: '',
      };
      writeLocalUsers([...users, created]);
      const { passwordHash: _, ...clean } = created;
      user = clean;
    }

    const session: AuthSession = {
      token: `mf_${provider}_${Date.now()}`,
      user,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    saveSession(session);
    return session;
  }

  async requestPasswordReset(email: string): Promise<void> {
    await delay(420);
    const normalized = email.trim().toLowerCase();
    if (!normalized.includes('@')) {
      throw new Error('Please enter a valid email address.');
    }
  }

  async verifyEmail(code: string): Promise<AuthSession> {
    await delay(320);
    const current = readStoredSession();
    if (!current) throw new Error('No active session.');
    if (code.trim().length < 4) {
      throw new Error('Enter any 4–6 digit verification code (mock mode).');
    }
    const updatedUser: AuthUser = { ...current.user, emailVerified: true };
    const users = readLocalUsers().map((u) =>
      u.id === updatedUser.id ? { ...u, emailVerified: true } : u
    );
    writeLocalUsers(users);
    const next: AuthSession = { ...current, user: updatedUser };
    saveSession(next);
    return next;
  }

  async updatePreferences(
    patch: Partial<Pick<AuthUser, 'role' | 'accent' | 'starterPreset' | 'onboardingComplete'>>
  ): Promise<AuthSession> {
    await delay(180);
    const current = readStoredSession();
    if (!current) throw new Error('No active session.');
    const updatedUser: AuthUser = { ...current.user, ...patch };
    const users = readLocalUsers().map((u) =>
      u.id === updatedUser.id ? { ...u, ...patch } : u
    );
    writeLocalUsers(users);
    const next: AuthSession = { ...current, user: updatedUser };
    saveSession(next);
    return next;
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
  }
}

/**
 * Optional free-tier Supabase GoTrue REST auth adapter when VITE_SUPABASE_URL
 * and VITE_SUPABASE_ANON_KEY are supplied in .env.
 */
class SupabaseRestAuthService implements AuthService {
  private url: string;
  private key: string;
  private fallback = new LocalMockAuthService();

  constructor(url: string, key: string) {
    this.url = url.replace(/\/$/, '');
    this.key = key;
  }

  private async authFetch(path: string, body: unknown, token?: string) {
    const res = await fetch(`${this.url}/auth/v1${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: this.key,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error_description || data?.msg || 'Authentication failed.');
    }
    return data;
  }

  async getSession() {
    return this.fallback.getSession();
  }

  async signIn(email: string, password: string): Promise<AuthSession> {
    const data = await this.authFetch('/token?grant_type=password', { email, password });
    const user: AuthUser = {
      id: data.user.id,
      email: data.user.email,
      name: data.user.user_metadata?.name || email.split('@')[0],
      emailVerified: Boolean(data.user.email_confirmed_at),
      role: data.user.user_metadata?.role || 'student',
      accent: data.user.user_metadata?.accent || 'ember',
      starterPreset: data.user.user_metadata?.starterPreset || 'aero300',
      onboardingComplete: Boolean(data.user.user_metadata?.onboardingComplete),
      provider: 'email',
      createdAt: data.user.created_at,
    };
    const session: AuthSession = {
      token: data.access_token,
      user,
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    };
    saveSession(session);
    return session;
  }

  async signUp(name: string, email: string, password: string): Promise<AuthSession> {
    const data = await this.authFetch('/signup', {
      email,
      password,
      data: { name, role: 'student', accent: 'ember', starterPreset: 'aero300', onboardingComplete: false },
    });
    const user: AuthUser = {
      id: data.user?.id ?? `sb_${Date.now()}`,
      email,
      name,
      emailVerified: Boolean(data.user?.email_confirmed_at),
      role: 'student',
      accent: 'ember',
      starterPreset: 'aero300',
      onboardingComplete: false,
      provider: 'email',
      createdAt: new Date().toISOString(),
    };
    const session: AuthSession = {
      token: data.access_token ?? `sb_pending_${Date.now()}`,
      user,
      expiresAt: Date.now() + 3600 * 1000,
    };
    saveSession(session);
    return session;
  }

  async signInWithProvider(provider: 'google' | 'github' | 'demo') {
    return this.fallback.signInWithProvider(provider);
  }

  async requestPasswordReset(email: string) {
    await this.authFetch('/recover', { email });
  }

  async verifyEmail(code: string) {
    return this.fallback.verifyEmail(code);
  }

  async updatePreferences(
    patch: Partial<Pick<AuthUser, 'role' | 'accent' | 'starterPreset' | 'onboardingComplete'>>
  ) {
    return this.fallback.updatePreferences(patch);
  }

  async signOut() {
    await this.fallback.signOut();
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnon);

export const authService: AuthService =
  supabaseUrl && supabaseAnon
    ? new SupabaseRestAuthService(supabaseUrl, supabaseAnon)
    : new LocalMockAuthService();
