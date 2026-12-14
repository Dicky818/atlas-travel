import { create } from 'zustand';

export type WorkspaceTab = 'explore' | 'wallet' | 'ledger' | 'prep';
export type ThemeMode = 'light' | 'dark';
export type MobileSheetState = 'peek' | 'half' | 'full';

function getInitialTheme(): ThemeMode {
  try {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
  } catch {
    // ignore
  }
  return 'light';
}

interface UiState {
  activeTab: WorkspaceTab;
  theme: ThemeMode;
  liveMode: boolean;
  mobileSheet: MobileSheetState;
  wishlistOpen: boolean;
  setActiveTab: (tab: WorkspaceTab) => void;
  toggleTheme: () => void;
  toggleLiveMode: () => void;
  cycleMobileSheet: () => void;
  setMobileSheet: (s: MobileSheetState) => void;
  setWishlistOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeTab: 'explore',
  theme: getInitialTheme(),
  liveMode: false,
  mobileSheet: 'half',
  wishlistOpen: false,

  setActiveTab: (activeTab) => set({ activeTab }),

  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('atlas_theme', next);
      } catch {
        // ignore
      }
      return { theme: next };
    }),

  toggleLiveMode: () => set((state) => ({ liveMode: !state.liveMode })),

  cycleMobileSheet: () =>
    set((state) => {
      const order: MobileSheetState[] = ['peek', 'half', 'full'];
      const next = order[(order.indexOf(state.mobileSheet) + 1) % order.length];
      return { mobileSheet: next };
    }),

  setMobileSheet: (mobileSheet) => set({ mobileSheet }),
  setWishlistOpen: (wishlistOpen) => set({ wishlistOpen }),
}));
