import { create } from 'zustand';

interface User {
  id: string;
  email: string;
  username: string;
  role: string;
  balance: number;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setUser: (user: User) => void;
  setToken: (token: string) => void;
  updateBalance: (balance: number) => void;
  logout: () => void;
  init: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,

  setUser: (user) => {
    set({ user });
    if (typeof window !== 'undefined') {
      localStorage.setItem('xaxino_user', JSON.stringify(user));
    }
  },

  setToken: (token) => {
    set({ token });
    if (typeof window !== 'undefined') {
      localStorage.setItem('xaxino_token', token);
    }
  },

  updateBalance: (balance) =>
    set((state) => ({
      user: state.user ? { ...state.user, balance } : null,
    })),

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('xaxino_token');
      localStorage.removeItem('xaxino_user');
    }
    set({ user: null, token: null });
  },

  init: () => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('xaxino_token');
      const userStr = localStorage.getItem('xaxino_user');
      if (token && userStr) {
        try {
          const user = JSON.parse(userStr);
          set({ token, user, isLoading: false });
        } catch {
          set({ isLoading: false });
        }
      } else {
        set({ isLoading: false });
      }
    } else {
      set({ isLoading: false });
    }
  },
}));
