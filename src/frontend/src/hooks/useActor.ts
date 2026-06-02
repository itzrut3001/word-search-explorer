// Local adapter: bind createActor so useActor() can be called without args throughout the codebase.
import { useActor as useCoreActor } from "@caffeineai/core-infrastructure";
import { createActor } from "../backend";

export function useActor() {
  return useCoreActor(createActor);
}
