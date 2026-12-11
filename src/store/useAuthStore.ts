import { create } from 'zustand';
import {
  type AuthSession,
  type AuthUser,
  authService,
} from '../services/authService';

interface AuthState {
  session: AuthSession | null;
  initialized: boolean;
  loading: boolean;
  hydrate: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthSession>;
  signUp: (name: string, email: string, password: string) => Promise<AuthSession>;
  signInWithProvider: (provider: 'google' | 'github' | 'demo') => Promise<AuthSession>;
  verifyEmail: (code: string) => Promise<AuthSession>;
  updatePreferences: (
    patch: Partial<Pick<AuthUser, 'role' | 'accent' | 'starterPreset' | 'onboardingComplete'>>
  ) => Promise<AuthSession>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  initialized: false,
  loading: false,

  hydrate: async () => {
    const session = await authService.getSession();
    set({ session, initialized: true });
  },

  signIn: async (email, password) => {
    set({ loading: true });
    try {
      const session = await authService.signIn(email, password);
      set({ session, loading: false, initialized: true });
      return session;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  signUp: async (name, email, password) => {
    set({ loading: true });
    try {
      const session = await authService.signUp(name, email, password);
      set({ session, loading: false, initialized: true });
      return session;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  signInWithProvider: async (provider) => {
    set({ loading: true });
    try {
      const session = await authService.signInWithProvider(provider);
      set({ session, loading: false, initialized: true });
      return session;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  verifyEmail: async (code) => {
    set({ loading: true });
    try {
      const session = await authService.verifyEmail(code);
      set({ session, loading: false });
      return session;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  updatePreferences: async (patch) => {
    const session = await authService.updatePreferences(patch);
    set({ session });
    return session;
  },

  signOut: async () => {
    await authService.signOut();
    set({ session: null });
  },
}));
