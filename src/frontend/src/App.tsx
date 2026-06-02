import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { GameApp } from "./components/GameApp";
import { GuestMergeDialog } from "./components/GuestMergeDialog";
import { LandingPage } from "./components/LandingPage";
import { LoadingScreen } from "./components/LoadingScreen";
import { useActor } from "./hooks/useActor";
import { useBackgroundMusic } from "./hooks/useBackgroundMusic";
import { useInternetIdentity } from "./hooks/useInternetIdentity";
import { useTranslation } from "./locales";
import { useGuestStore } from "./stores/guestStore";
import { useSettingsStore } from "./stores/settingsStore";
import { disposeSynths, ensureAudioContext } from "./utils/sounds";

function useAudioContextInit() {
  const musicEnabled = useSettingsStore((s) => s.musicEnabled);
  const soundsEnabled = useSettingsStore((s) => s.soundsEnabled);
  const setAudioContextReady = useSettingsStore((s) => s.setAudioContextReady);

  useEffect(() => {
    if (!musicEnabled && !soundsEnabled) return;

    const handleInteraction = async () => {
      const ready = await ensureAudioContext();
      if (ready) {
        setAudioContextReady(true);
      }
      document.removeEventListener("click", handleInteraction);
      document.removeEventListener("touchstart", handleInteraction);
    };

    document.addEventListener("click", handleInteraction);
    document.addEventListener("touchstart", handleInteraction);

    return () => {
      document.removeEventListener("click", handleInteraction);
      document.removeEventListener("touchstart", handleInteraction);
    };
  }, [musicEnabled, soundsEnabled, setAudioContextReady]);

  useEffect(() => {
    const handleUnload = () => disposeSynths();
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      disposeSynths();
    };
  }, []);
}

function AuthenticatedApp({ onGuestLogin }: { onGuestLogin?: () => void }) {
  useBackgroundMusic();
  return <GameApp isGuest={false} onGuestLogin={onGuestLogin} />;
}

function AppContent() {
  const { identity, login, isInitializing, isLoggingIn } =
    useInternetIdentity();
  const { actor, isFetching } = useActor();
  const { t } = useTranslation();
  useAudioContextInit();

  const [isGuestMode, setIsGuestMode] = useState(false);
  const [showMergeDialog, setShowMergeDialog] = useState(false);

  const guestProgress = useGuestStore((s) => s.progress);
  const guestInit = useGuestStore((s) => s.init);
  const guestClear = useGuestStore((s) => s.clearProgress);

  // When identity signs in after guest play, show merge dialog
  useEffect(() => {
    if (!identity) return;
    if (guestProgress) {
      setIsGuestMode(false);
      setShowMergeDialog(true);
    }
  }, [identity, guestProgress]);

  const handleGuestPlay = () => {
    guestInit();
    setIsGuestMode(true);
  };

  const handleGuestLogin = () => {
    // Guest in-game sign-in: triggers II login, identity effect handles merge
    login();
  };

  const handleMerged = () => {
    guestClear();
    setShowMergeDialog(false);
  };

  const handleDismissMerge = () => {
    guestClear();
    setShowMergeDialog(false);
  };

  if (isInitializing) {
    return <LoadingScreen message={t("loading.initializing")} />;
  }

  // Guest merge flow after II sign-in
  if (showMergeDialog && identity && guestProgress) {
    if (!actor || isFetching) {
      return <LoadingScreen message={t("loading.connectingBackend")} />;
    }
    return (
      <GuestMergeDialog
        open
        guestProgress={guestProgress}
        onMerged={handleMerged}
        onDismiss={handleDismissMerge}
      />
    );
  }

  // Guest game mode
  if (isGuestMode && !identity) {
    return <GameApp isGuest onGuestLogin={handleGuestLogin} />;
  }

  // Not authenticated, not guest
  if (!identity) {
    return (
      <LandingPage
        onLogin={login}
        onGuestPlay={handleGuestPlay}
        isLoggingIn={isLoggingIn}
      />
    );
  }

  if (!actor || isFetching) {
    return <LoadingScreen message={t("loading.connectingBackend")} />;
  }

  return <AuthenticatedApp onGuestLogin={handleGuestLogin} />;
}

const App = () => {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <AppContent />
      <Toaster position="bottom-right" />
    </ThemeProvider>
  );
};

export default App;
