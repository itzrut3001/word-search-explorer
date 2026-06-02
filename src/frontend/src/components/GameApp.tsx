import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { useAudio } from "../hooks/useAudio";
import {
  useDailyPuzzle,
  useGuestProgress,
  useProfile,
  useProgress,
} from "../hooks/useQueries";
import { useTranslation } from "../locales";
import { useGuestStore } from "../stores/guestStore";
import {
  MAX_LEVEL,
  THEME_ORDER,
  getNextPuzzle,
} from "../utils/progressHelpers";
import type { ThemeId } from "../utils/themes";
import { CollectionAlbum } from "./CollectionAlbum";
import { GameBoard } from "./GameBoard";
import { Header } from "./Header";
import { HomeMenu } from "./HomeMenu";
import { JourneyMap } from "./JourneyMap";
import { LetterGrid as AnimatedLetterGrid } from "./LandingLetterGrid";
import { LevelMap } from "./LevelMap";
import { LoadingScreen } from "./LoadingScreen";
import { ProfileSetupDialog } from "./ProfileSetupDialog";

type Screen = "home" | "journey" | "levels" | "play" | "collection" | "daily";

interface GameAppProps {
  isGuest?: boolean;
  onGuestLogin?: () => void;
}

export function GameApp({ isGuest = false, onGuestLogin }: GameAppProps) {
  const {
    data: profile,
    isLoading: isLoadingProfile,
    isError: isProfileError,
  } = useProfile();
  const { data: authProgress, isError: isProgressError } = useProgress();
  const guestProgressData = useGuestProgress(isGuest);
  const progress = isGuest ? guestProgressData : authProgress;
  const { data: dailyInfo, isError: isDailyError } = useDailyPuzzle(isGuest);
  const [screen, setScreen] = useState<Screen>("home");
  const [selectedTheme, setSelectedTheme] = useState<ThemeId | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [puzzleKey, setPuzzleKey] = useState(0);
  // For guests, use a default display name
  const guestProgress = useGuestStore((s) => s.progress);
  const hasProfile = isGuest ? true : profile?.name;
  const displayName = isGuest
    ? (guestProgress?.guestId.slice(0, 8) ?? "Guest")
    : (profile?.name ?? "");
  const { t } = useTranslation();
  const { playBack } = useAudio();

  useEffect(() => {
    if (isProfileError) {
      toast.error(t("errors.loadProfile"));
    }
  }, [isProfileError, t]);

  useEffect(() => {
    if (isProgressError) {
      toast.error(t("errors.loadProgress"));
    }
  }, [isProgressError, t]);

  useEffect(() => {
    if (isDailyError) {
      toast.error(t("errors.loadDaily"));
    }
  }, [isDailyError, t]);

  if (!isGuest && isLoadingProfile) {
    return <LoadingScreen message={t("loading.loadingProfile")} />;
  }

  const themeProgress = progress?.themeProgress ?? [];

  const handleNavigate = (target: "play" | "collection") => {
    if (target === "play") {
      setScreen("journey");
    } else {
      setScreen(target);
    }
  };

  const handleSelectTheme = (themeId: ThemeId) => {
    setSelectedTheme(themeId);
    setScreen("levels");
  };

  const handleSelectLevel = (level: number) => {
    setSelectedLevel(level);
    setPuzzleKey((k) => k + 1);
    setScreen("play");
  };

  const handleNextPuzzle = () => {
    if (!selectedTheme || !selectedLevel) return;
    const next = getNextPuzzle(selectedTheme, selectedLevel);
    if (next && next.themeId === selectedTheme) {
      setSelectedLevel(next.level);
      setPuzzleKey((k) => k + 1);
    } else if (next) {
      // Different theme — go to journey to show the newly unlocked theme
      setScreen("journey");
    } else {
      // All done
      setScreen("journey");
    }
  };

  const handleBackToJourney = () => {
    setScreen("journey");
  };

  const handleDailyPuzzle = () => {
    if (dailyInfo && !dailyInfo.alreadyCompleted) {
      setPuzzleKey((k) => k + 1);
      setScreen("daily");
    }
  };

  const handleDailyComplete = () => {
    setScreen("home");
  };

  const stats = {
    coins: progress?.coins ?? 0,
    hints: progress?.hints ?? 3,
    puzzlesCompleted: themeProgress.reduce((sum, [, level]) => sum + level, 0),
  };

  const isLastLevelInTheme = selectedLevel === MAX_LEVEL;
  const isLastTheme = selectedTheme === THEME_ORDER[THEME_ORDER.length - 1];

  return (
    <div className="h-screen bg-background relative flex flex-col overflow-hidden">
      <AnimatedLetterGrid />
      {!isGuest && <ProfileSetupDialog open={!hasProfile} />}
      {hasProfile && (
        <>
          <Header
            userName={displayName}
            variant={screen === "home" ? "menu" : "default"}
            coins={stats.coins}
            isGuest={isGuest}
            onGuestLogin={onGuestLogin}
          />

          {screen === "home" && (
            <HomeMenu
              onNavigate={handleNavigate}
              onDailyPuzzle={handleDailyPuzzle}
              stats={stats}
            />
          )}

          {screen === "journey" && (
            <JourneyMap
              themeProgress={themeProgress}
              onSelectTheme={handleSelectTheme}
              onBack={() => setScreen("home")}
            />
          )}

          {screen === "levels" && selectedTheme && (
            <LevelMap
              themeId={selectedTheme}
              themeProgress={themeProgress}
              onSelectLevel={handleSelectLevel}
              onBack={() => setScreen("journey")}
            />
          )}

          {screen === "play" && selectedTheme && selectedLevel && (
            <main className="flex-1 flex flex-col items-center sm:justify-center px-4 sm:px-0 py-2 relative z-10 overflow-y-auto">
              <div className="w-full max-w-md mb-2 flex items-center justify-between">
                <Button
                  variant="ghost"
                  className="gap-2 px-2"
                  onClick={() => {
                    playBack();
                    setScreen("levels");
                  }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  {t("common.back")}
                </Button>
                <div className="flex items-center gap-2 bg-card rounded-lg border border-border px-3 py-1.5 shadow-sm">
                  <span className="text-sm font-semibold text-secondary">
                    {t(`themes.${selectedTheme}`)}
                  </span>
                  <span className="w-px h-3.5 bg-border" />
                  <span className="text-sm font-semibold text-chart-5">
                    {t("game.level", { level: selectedLevel })}
                  </span>
                </div>
              </div>
              <div className="max-w-md mx-auto w-full">
                <GameBoard
                  key={puzzleKey}
                  themeId={selectedTheme}
                  level={selectedLevel}
                  savedPuzzle={progress?.currentPuzzle ?? null}
                  isLastLevelInTheme={isLastLevelInTheme}
                  isLastTheme={isLastTheme}
                  hints={progress?.hints ?? 3}
                  lastHintRegenTime={progress?.lastHintRegenTime ?? 0}
                  coins={progress?.coins ?? 0}
                  onNextPuzzle={handleNextPuzzle}
                  onBackToJourney={handleBackToJourney}
                  onViewCollection={() => setScreen("collection")}
                />
              </div>
            </main>
          )}

          {screen === "collection" && (
            <CollectionAlbum
              themeProgress={themeProgress}
              onBack={() => setScreen("home")}
            />
          )}

          {screen === "daily" && dailyInfo && (
            <main className="flex-1 flex flex-col items-center sm:justify-center px-4 sm:px-0 py-2 relative z-10 overflow-y-auto">
              <div className="w-full max-w-md mb-2 flex items-center justify-between">
                <Button
                  variant="ghost"
                  className="gap-2 px-2"
                  onClick={() => {
                    playBack();
                    setScreen("home");
                  }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  {t("common.back")}
                </Button>
                <div className="flex items-center gap-2 bg-card rounded-lg border border-border px-3 py-1.5 shadow-sm">
                  <span className="text-sm font-semibold text-secondary">
                    {t("daily.title")}
                  </span>
                </div>
              </div>
              <div className="max-w-md mx-auto w-full">
                <GameBoard
                  key={puzzleKey}
                  themeId={dailyInfo.themeId as ThemeId}
                  level={dailyInfo.level}
                  savedPuzzle={null}
                  isLastLevelInTheme={false}
                  isLastTheme={false}
                  hints={progress?.hints ?? 3}
                  lastHintRegenTime={progress?.lastHintRegenTime ?? 0}
                  coins={progress?.coins ?? 0}
                  onBackToJourney={handleDailyComplete}
                  onViewCollection={() => setScreen("collection")}
                  isDailyMode
                  dailySeed={dailyInfo.seed}
                  onDailyComplete={handleDailyComplete}
                  isGuest={isGuest}
                />
              </div>
            </main>
          )}
        </>
      )}
    </div>
  );
}
