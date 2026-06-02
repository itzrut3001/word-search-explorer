import { useMemo } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import {
  type PuzzleResult,
  generatePuzzle,
  selectWordsForLevel,
} from "../utils/puzzleGenerator";
import { LEVEL_CONFIG, type ThemeId } from "../utils/themes";
import { getWordList } from "../utils/wordLists";

export function usePuzzleGenerator(
  theme: ThemeId,
  level: number,
  seed?: number,
): PuzzleResult {
  const language = useSettingsStore((s) => s.language);
  const levelConfig = LEVEL_CONFIG[level] ?? LEVEL_CONFIG[1];

  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional
  return useMemo(() => {
    // Use seed to force re-generation when needed
    void seed;

    const wordPool = getWordList(language, theme);
    const words = selectWordsForLevel(wordPool, levelConfig);
    return generatePuzzle(words, levelConfig.gridSize);
  }, [theme, level, language, levelConfig, seed]);
}
