import { create } from 'zustand';
import {
  loadAuthSession,
  saveAuthSession,
  verifyAndConnectGitHub,
  type AuthSession,
} from '../core/storage';

interface AuthState {
  session: AuthSession | null;
  connecting: boolean;
  error: string | null;
  connectGitHub: (token: string, repo: string) => Promise<void>;
  startLocalMode: (name?: string) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: loadAuthSession(),
  connecting: false,
  error: null,

  connectGitHub: async (token, repo) => {
    set({ connecting: true, error: null });
    try {
      const session = await verifyAndConnectGitHub(token, repo);
      set({ session, connecting: false, error: null });
    } catch (e) {
      set({
        connecting: false,
        error: e instanceof Error ? e.message : '無法連結 GitHub 儲存庫',
      });
      throw e;
    }
  },

  startLocalMode: (name = '本機旅人') => {
    const session: AuthSession = {
      mode: 'local',
      token: '',
      owner: '',
      repo: '',
      userLogin: 'local',
      userName: name.trim() || '本機旅人',
      avatarUrl: '',
    };
    saveAuthSession(session);
    set({ session, error: null });
  },

  signOut: () => {
    saveAuthSession(null);
    set({ session: null, error: null });
  },
}));
