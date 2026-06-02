import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface GuestProgress {
  guestId: string;
  coins: number;
  hints: number;
  themeProgress: Record<string, number>;
  completedCount: number;
  /** Keys are date strings like '2024-01-15', value true means daily completed that day */
  dailyCompleted: Record<string, boolean>;
}

function generateGuestId(): string {
  return `guest-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

const DEFAULT_PROGRESS: Omit<GuestProgress, "guestId"> = {
  coins: 10,
  hints: 3,
  themeProgress: {},
  completedCount: 0,
  dailyCompleted: {},
};

interface GuestStore {
  progress: GuestProgress | null;
  /** Initialise guest session (idempotent). */
  init: () => GuestProgress;
  setProgress: (updater: (prev: GuestProgress) => GuestProgress) => void;
  clearProgress: () => void;
  hasProgress: () => boolean;
}

export const useGuestStore = create<GuestStore>()(
  persist(
    (set, get) => ({
      progress: null,

      init: () => {
        const existing = get().progress;
        if (existing) return existing;
        const fresh: GuestProgress = {
          guestId: generateGuestId(),
          ...DEFAULT_PROGRESS,
        };
        set({ progress: fresh });
        return fresh;
      },

      setProgress: (updater) => {
        const current = get().progress;
        if (!current) return;
        set({ progress: updater(current) });
      },

      clearProgress: () => set({ progress: null }),

      hasProgress: () => {
        const p = get().progress;
        return (
          !!p && (p.coins !== DEFAULT_PROGRESS.coins || p.completedCount > 0)
        );
      },
    }),
    {
      name: "word-search-guest-progress",
    },
  ),
);
