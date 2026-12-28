import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { School, User } from '../types';

interface AppState {
  user: User | null;
  school: School | null;
  photoUrl: string | null;
  isAuthenticated: boolean;
  isOffline: boolean;

  setUser: (user: User | null) => void;
  setSchool: (school: School | null) => void;
  setPhotoUrl: (photoUrl: string | null) => void;
  setOffline: (offline: boolean) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      user: null,
      school: null,
      photoUrl: null,
      isAuthenticated: false,
      isOffline: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setSchool: (school) => set({ school }),
      setPhotoUrl: (photoUrl) => set({ photoUrl }),
      setOffline: (isOffline) => set({ isOffline }),
      logout: () => set({ user: null, school: null, photoUrl: null, isAuthenticated: false }),
    }),
    {
      name: 'bridgeed-storage',
    },
  ),
);