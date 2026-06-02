import { useCallback } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import {
  playBack as _playBack,
  playHintUsed as _playHintUsed,
  playInvalidSelection as _playInvalidSelection,
  playLetterSelect as _playLetterSelect,
  playLetterSwipe as _playLetterSwipe,
  playLocked as _playLocked,
  playModalOpen as _playModalOpen,
  playNavigate as _playNavigate,
  playPuzzleComplete as _playPuzzleComplete,
  playTap as _playTap,
  playTimeUp as _playTimeUp,
  playTimerTick as _playTimerTick,
  playToggle as _playToggle,
  playWordFound as _playWordFound,
} from "../utils/sounds";

export function useAudio() {
  const soundsEnabled = useSettingsStore((s) => s.soundsEnabled);

  const playLetterSelect = useCallback(() => {
    if (soundsEnabled) _playLetterSelect();
  }, [soundsEnabled]);

  const playLetterSwipe = useCallback(
    (index: number) => {
      if (soundsEnabled) _playLetterSwipe(index);
    },
    [soundsEnabled],
  );

  const playWordFound = useCallback(() => {
    if (soundsEnabled) _playWordFound();
  }, [soundsEnabled]);

  const playPuzzleComplete = useCallback(() => {
    if (soundsEnabled) _playPuzzleComplete();
  }, [soundsEnabled]);

  const playHintUsed = useCallback(() => {
    if (soundsEnabled) _playHintUsed();
  }, [soundsEnabled]);

  const playInvalidSelection = useCallback(() => {
    if (soundsEnabled) _playInvalidSelection();
  }, [soundsEnabled]);

  const playTap = useCallback(() => {
    if (soundsEnabled) _playTap();
  }, [soundsEnabled]);

  const playNavigate = useCallback(() => {
    if (soundsEnabled) _playNavigate();
  }, [soundsEnabled]);

  const playBack = useCallback(() => {
    if (soundsEnabled) _playBack();
  }, [soundsEnabled]);

  const playLocked = useCallback(() => {
    if (soundsEnabled) _playLocked();
  }, [soundsEnabled]);

  const playToggle = useCallback(() => {
    if (soundsEnabled) _playToggle();
  }, [soundsEnabled]);

  const playModalOpen = useCallback(() => {
    if (soundsEnabled) _playModalOpen();
  }, [soundsEnabled]);

  const playTimerTick = useCallback(() => {
    if (soundsEnabled) _playTimerTick();
  }, [soundsEnabled]);

  const playTimeUp = useCallback(() => {
    if (soundsEnabled) _playTimeUp();
  }, [soundsEnabled]);

  return {
    playLetterSelect,
    playLetterSwipe,
    playWordFound,
    playPuzzleComplete,
    playHintUsed,
    playInvalidSelection,
    playTap,
    playNavigate,
    playBack,
    playLocked,
    playToggle,
    playModalOpen,
    playTimerTick,
    playTimeUp,
  };
}
