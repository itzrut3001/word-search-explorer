import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useGuestStore } from "../stores/guestStore";
import { getEffectiveHints } from "../utils/hintHelpers";
import { useActor } from "./useActor";
import { useInternetIdentity } from "./useInternetIdentity";

// Types

export interface SavedPuzzle {
  themeId: string;
  puzzleIndex: number;
  grid: string[][];
  words: string[];
  foundWords: string[];
  hintsUsed: number;
}

export interface GameProgress {
  coins: number;
  hints: number;
  lastHintRegenTime: number;
  themeProgress: Array<[string, number]>;
  currentPuzzle: SavedPuzzle | null;
  lastDailyCompletion: number;
}

export interface DailyPuzzleInfo {
  themeId: string;
  level: number;
  seed: number;
  alreadyCompleted: boolean;
}

// Helper functions

const PROGRESS_CACHE_KEY = "word-search-progress";

function getCachedProgress(): GameProgress | null {
  try {
    const cached = localStorage.getItem(PROGRESS_CACHE_KEY);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
}

function setCachedProgress(progress: GameProgress): void {
  try {
    localStorage.setItem(PROGRESS_CACHE_KEY, JSON.stringify(progress));
  } catch {
    // localStorage full or unavailable
  }
}

// Convert backend bigints to frontend numbers
// caffeine-bindgen converts Motoko optionals to T | null at runtime
function convertProgress(raw: {
  coins: bigint;
  hints: bigint;
  lastHintRegenTime: bigint;
  themeProgress: Array<[string, bigint]>;
  currentPuzzle?: unknown;
  lastDailyCompletion: bigint;
}): GameProgress {
  const puzzle = raw.currentPuzzle as {
    themeId: string;
    puzzleIndex: bigint;
    grid: string[][];
    words: string[];
    foundWords: string[];
    hintsUsed: bigint;
  } | null;

  return {
    coins: Number(raw.coins),
    hints: Number(raw.hints),
    lastHintRegenTime: Number(raw.lastHintRegenTime),
    themeProgress: raw.themeProgress.map(
      ([id, level]) => [id, Number(level)] as [string, number],
    ),
    currentPuzzle: puzzle
      ? {
          themeId: puzzle.themeId,
          puzzleIndex: Number(puzzle.puzzleIndex),
          grid: puzzle.grid,
          words: puzzle.words,
          foundWords: puzzle.foundWords,
          hintsUsed: Number(puzzle.hintsUsed),
        }
      : null,
    lastDailyCompletion: Number(raw.lastDailyCompletion),
  };
}

function convertDailyInfo(raw: {
  themeId: string;
  level: bigint;
  seed: bigint;
  alreadyCompleted: boolean;
}): DailyPuzzleInfo {
  return {
    themeId: raw.themeId,
    level: Number(raw.level),
    seed: Number(raw.seed),
    alreadyCompleted: raw.alreadyCompleted,
  };
}

// Query key hooks

function useProgressQueryKey() {
  const { identity } = useInternetIdentity();
  return ["progress", identity?.getPrincipal().toString()];
}

function useDailyQueryKey() {
  const { identity } = useInternetIdentity();
  return ["dailyPuzzle", identity?.getPrincipal().toString()];
}

// Profile hooks

export function useProfile() {
  const { actor, isFetching } = useActor();
  const { identity } = useInternetIdentity();

  return useQuery({
    queryKey: ["profile", identity?.getPrincipal().toString()],
    queryFn: async () => {
      if (!actor) throw new Error("Actor not ready");
      const result = await actor.getProfile();
      return result ?? null;
    },
    enabled: !!actor && !isFetching && !!identity,
  });
}

export function useSetProfile() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const { identity } = useInternetIdentity();

  return useMutation({
    mutationFn: async ({ name }: { name: string }) => {
      if (!actor) throw new Error("Actor not ready");
      await actor.setProfile(name);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["profile", identity?.getPrincipal().toString()],
      });
    },
  });
}

// Progress hooks

export function useProgress() {
  const { actor, isFetching } = useActor();
  const { identity } = useInternetIdentity();
  const queryKey = useProgressQueryKey();

  return useQuery({
    queryKey,
    queryFn: async () => {
      if (!actor) throw new Error("Actor not ready");
      const result = await actor.getProgress();
      const progress = convertProgress(result);
      setCachedProgress(progress);
      return progress;
    },
    enabled: !!actor && !isFetching && !!identity,
    placeholderData: () => getCachedProgress() ?? undefined,
  });
}

export function useStartPuzzle() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const queryKey = useProgressQueryKey();

  return useMutation({
    mutationFn: async ({
      themeId,
      puzzleIndex,
      grid,
      words,
    }: {
      themeId: string;
      puzzleIndex: number;
      grid: string[][];
      words: string[];
    }) => {
      if (!actor) throw new Error("Actor not ready");
      await actor.startPuzzle(themeId, BigInt(puzzleIndex), grid, words);
    },
    onSuccess: (_, { themeId, puzzleIndex, grid, words }) => {
      const previous = queryClient.getQueryData<GameProgress>(queryKey);
      if (previous) {
        const updated = {
          ...previous,
          currentPuzzle: {
            themeId,
            puzzleIndex,
            grid,
            words,
            foundWords: [],
            hintsUsed: 0,
          },
        };
        queryClient.setQueryData(queryKey, updated);
        setCachedProgress(updated);
      }
    },
  });
}

export function useSaveFoundWord() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const queryKey = useProgressQueryKey();

  return useMutation({
    mutationFn: async ({ word }: { word: string }) => {
      if (!actor) throw new Error("Actor not ready");
      await actor.saveFoundWord(word);
    },
    onSuccess: (_, { word }) => {
      const previous = queryClient.getQueryData<GameProgress>(queryKey);
      if (previous?.currentPuzzle) {
        const updated = {
          ...previous,
          currentPuzzle: {
            ...previous.currentPuzzle,
            foundWords: [...previous.currentPuzzle.foundWords, word],
          },
        };
        queryClient.setQueryData(queryKey, updated);
        setCachedProgress(updated);
      }
    },
  });
}

export function useCompletePuzzle() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const queryKey = useProgressQueryKey();

  return useMutation({
    mutationFn: async ({
      hintsUsed,
      timedCompletion,
    }: {
      hintsUsed: number;
      timedCompletion: boolean;
    }): Promise<boolean> => {
      if (!actor) throw new Error("Actor not ready");
      // Returns true if first-time completion, false if replay
      return actor.completePuzzle(BigInt(hintsUsed), timedCompletion);
    },
    onSuccess: (isFirstTime, { hintsUsed, timedCompletion }) => {
      const previous = queryClient.getQueryData<GameProgress>(queryKey);
      if (previous) {
        const puzzleIndex = previous.currentPuzzle?.puzzleIndex ?? 0;
        const completedLevel = puzzleIndex + 1;

        // Base coins: 20 if no hints, 10 otherwise
        let earnedCoins = hintsUsed === 0 ? 20 : 10;

        // Timed completion bonus
        if (timedCompletion) {
          earnedCoins += 10;
        }

        // Chapter completion bonus - only on first-time completion of level 5
        const isChapterComplete = completedLevel === 5 && isFirstTime;
        if (isChapterComplete) {
          earnedCoins += 50;
        }

        // Update themeProgress
        const themeId = previous.currentPuzzle?.themeId;
        let themeProgress = previous.themeProgress;
        if (themeId) {
          const existing = themeProgress.find(([id]) => id === themeId);
          if (existing) {
            themeProgress = themeProgress.map(([id, level]) =>
              id === themeId
                ? [id, Math.max(level, completedLevel)]
                : [id, level],
            ) as Array<[string, number]>;
          } else {
            themeProgress = [...themeProgress, [themeId, completedLevel]];
          }
        }

        // Hint bonus: 2 if no hints used, 1 otherwise
        const hintBonus = isChapterComplete ? (hintsUsed === 0 ? 2 : 1) : 0;
        const effectiveHints = getEffectiveHints(
          previous.hints,
          previous.lastHintRegenTime,
        );

        const updated: GameProgress = {
          ...previous,
          coins: previous.coins + earnedCoins,
          hints: Math.min(effectiveHints + hintBonus, 5),
          lastHintRegenTime: Date.now() * 1_000_000,
          themeProgress,
          currentPuzzle: null,
        };
        queryClient.setQueryData(queryKey, updated);
        setCachedProgress(updated);
      }
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useClearCurrentPuzzle() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const queryKey = useProgressQueryKey();

  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Actor not ready");
      await actor.clearCurrentPuzzle();
    },
    onSuccess: () => {
      const previous = queryClient.getQueryData<GameProgress>(queryKey);
      if (previous) {
        const updated: GameProgress = {
          ...previous,
          currentPuzzle: null,
        };
        queryClient.setQueryData(queryKey, updated);
        setCachedProgress(updated);
      }
    },
  });
}

// Hint hooks

export function useUseHint() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const queryKey = useProgressQueryKey();

  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Actor not ready");
      const triggerHint = actor.useHint.bind(actor);
      await triggerHint();
    },
    onSuccess: () => {
      const previous = queryClient.getQueryData<GameProgress>(queryKey);
      if (previous) {
        const effective = getEffectiveHints(
          previous.hints,
          previous.lastHintRegenTime,
        );
        const updated: GameProgress = {
          ...previous,
          hints: effective - 1,
          lastHintRegenTime: Date.now() * 1_000_000,
        };
        queryClient.setQueryData(queryKey, updated);
        setCachedProgress(updated);
      }
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useBuyHint() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const queryKey = useProgressQueryKey();

  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Actor not ready");
      await actor.buyHint();
    },
    onSuccess: () => {
      const previous = queryClient.getQueryData<GameProgress>(queryKey);
      if (previous) {
        const effective = getEffectiveHints(
          previous.hints,
          previous.lastHintRegenTime,
        );
        const updated: GameProgress = {
          ...previous,
          coins: previous.coins - 100,
          hints: effective + 1,
          lastHintRegenTime: Date.now() * 1_000_000,
        };
        queryClient.setQueryData(queryKey, updated);
        setCachedProgress(updated);
      }
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

// Daily puzzle hooks
// Guest progress hook — reads live from guestStore for reactive updates
export function useGuestProgress(enabled: boolean): GameProgress | null {
  const guestData = useGuestStore((s) => s.progress);
  if (!enabled || !guestData) return null;

  const themeProgress: Array<[string, number]> = Object.entries(
    guestData.themeProgress,
  );

  return {
    coins: guestData.coins,
    hints: guestData.hints,
    lastHintRegenTime: 0,
    themeProgress,
    currentPuzzle: null,
    lastDailyCompletion: 0,
  };
}

/**
 * Get today's date string key, e.g. '2024-01-15'
 */
function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Deterministic daily puzzle info derived from the current date (no backend call).
 * Uses the date as a seed so all guests get the same theme/level on a given day.
 */
function getGuestDailyInfo(alreadyCompleted: boolean): DailyPuzzleInfo {
  const themes = [
    "animals",
    "food",
    "fruits",
    "colors",
    "body",
    "family",
    "clothing",
    "kitchen",
    "school",
    "garden",
    "birds",
    "insects",
    "weather",
    "ocean",
    "sports",
    "music",
    "travel",
    "space",
    "tools",
    "countries",
    "vehicles",
    "flowers",
    "desserts",
    "jobs",
    "furniture",
    "drinks",
    "gems",
    "dance",
    "trees",
    "reptiles",
    "seasons",
    "cinema",
    "farm",
    "toys",
    "spices",
    "metals",
    "accessories",
    "shapes",
    "feelings",
    "water",
    "mountains",
    "seafood",
    "camping",
    "circus",
    "pirates",
    "castle",
    "jungle",
    "desert",
    "arctic",
    "carnival",
  ];
  const now = new Date();
  // Day-of-year as a simple numeric seed
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime();
  const dayOfYear = Math.floor(diff / 86_400_000);
  const themeIndex = dayOfYear % themes.length;
  const level = (dayOfYear % 5) + 1;
  const seed = dayOfYear * 31 + themeIndex;
  return {
    themeId: themes[themeIndex],
    level,
    seed,
    alreadyCompleted,
  };
}

export function useDailyPuzzle(isGuest = false) {
  const { actor, isFetching } = useActor();
  const { identity } = useInternetIdentity();
  const queryKey = useDailyQueryKey();
  const guestDailyCompleted = useGuestStore(
    (s) => s.progress?.dailyCompleted ?? {},
  );

  // For guests: derive daily info locally, no actor call needed
  const guestQuery = useQuery({
    queryKey: ["dailyPuzzle", "guest"],
    queryFn: async (): Promise<DailyPuzzleInfo> => {
      const todayKey = getTodayKey();
      const completed = !!guestDailyCompleted[todayKey];
      return getGuestDailyInfo(completed);
    },
    enabled: isGuest,
    staleTime: 60_000,
  });

  const authQuery = useQuery({
    queryKey,
    queryFn: async () => {
      if (!actor) throw new Error("Actor not ready");
      const result = await actor.getDailyPuzzle();
      return convertDailyInfo(result);
    },
    enabled: !isGuest && !!actor && !isFetching && !!identity,
    staleTime: 60_000,
  });

  return isGuest ? guestQuery : authQuery;
}

export function useCompleteDailyPuzzle(isGuest = false) {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  const dailyQueryKey = useDailyQueryKey();
  const progressQueryKey = useProgressQueryKey();
  const guestSetProgress = useGuestStore((s) => s.setProgress);

  return useMutation({
    mutationFn: async ({
      hintsUsed,
    }: { hintsUsed: number }): Promise<number> => {
      if (isGuest) {
        // Guests earn coins locally; base: 20 no hints, 10 with hints
        return hintsUsed === 0 ? 20 : 10;
      }
      if (!actor) throw new Error("Actor not ready");
      const earnedCoins = await actor.completeDailyPuzzle(BigInt(hintsUsed));
      return Number(earnedCoins);
    },
    onSuccess: (earnedCoins) => {
      if (isGuest) {
        const todayKey = getTodayKey();
        // Mark daily completed in guestStore
        guestSetProgress((prev) => ({
          ...prev,
          coins: prev.coins + earnedCoins,
          dailyCompleted: { ...prev.dailyCompleted, [todayKey]: true },
        }));
        // Update cached query to reflect completion
        queryClient.setQueryData<DailyPuzzleInfo>(
          ["dailyPuzzle", "guest"],
          (old) => (old ? { ...old, alreadyCompleted: true } : old),
        );
        return;
      }

      // Update daily puzzle to show completed
      queryClient.setQueryData<DailyPuzzleInfo>(dailyQueryKey, (old) =>
        old ? { ...old, alreadyCompleted: true } : old,
      );

      // Update progress with new coins
      const previous = queryClient.getQueryData<GameProgress>(progressQueryKey);
      if (previous) {
        const updated: GameProgress = {
          ...previous,
          coins: previous.coins + earnedCoins,
          lastDailyCompletion: Date.now() * 1_000_000,
        };
        queryClient.setQueryData(progressQueryKey, updated);
        setCachedProgress(updated);
      }

      queryClient.invalidateQueries({ queryKey: progressQueryKey });
      queryClient.invalidateQueries({ queryKey: dailyQueryKey });
    },
  });
}
