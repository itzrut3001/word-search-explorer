import { CheckCircle2, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { useActor } from "../hooks/useActor";
import type { GuestProgress } from "../stores/guestStore";

interface GuestMergeDialogProps {
  open: boolean;
  guestProgress: GuestProgress;
  onMerged: () => void;
  onDismiss: () => void;
}

export function GuestMergeDialog({
  open,
  guestProgress,
  onMerged,
  onDismiss,
}: GuestMergeDialogProps) {
  const { actor } = useActor();
  const [status, setStatus] = useState<"idle" | "merging" | "done" | "error">(
    "idle",
  );
  const [errorMsg, setErrorMsg] = useState("");

  const handleMerge = useCallback(async () => {
    if (!actor) return;
    setStatus("merging");
    try {
      const themeProgressEntries: Array<[string, bigint]> = Object.entries(
        guestProgress.themeProgress,
      ).map(([id, level]) => [id, BigInt(level)]);

      const result = await actor.mergeGuestProgress(
        BigInt(guestProgress.coins),
        BigInt(guestProgress.hints),
        themeProgressEntries,
        BigInt(guestProgress.completedCount),
      );

      if (result.__kind__ === "err") {
        setErrorMsg(result.err);
        setStatus("error");
      } else {
        setStatus("done");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Merge failed");
      setStatus("error");
    }
  }, [actor, guestProgress]);

  // Auto-trigger merge when dialog opens and actor is ready
  useEffect(() => {
    if (!open || !actor || status !== "idle") return;
    void handleMerge();
  }, [open, actor, status, handleMerge]);

  const handleContinue = () => {
    onMerged();
  };

  return (
    <Dialog open={open}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {status === "done" ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-primary" />
                Progress Merged!
              </>
            ) : (
              "Merging Guest Progress"
            )}
          </DialogTitle>
          <DialogDescription>
            {status === "idle" || status === "merging" ? (
              "Transferring your guest progress to your account…"
            ) : status === "done" ? (
              <span>
                Your guest coins (<strong>{guestProgress.coins}</strong>), hints
                (<strong>{guestProgress.hints}</strong>), and{" "}
                <strong>{guestProgress.completedCount}</strong> completed
                puzzle(s) have been added to your account.
              </span>
            ) : (
              <span className="text-destructive">
                Could not merge progress: {errorMsg}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        {(status === "idle" || status === "merging") && (
          <div className="flex justify-center py-4">
            <Loader2
              className="h-8 w-8 animate-spin text-primary"
              data-ocid="guest_merge.loading_state"
            />
          </div>
        )}

        {(status === "done" || status === "error") && (
          <DialogFooter>
            <Button
              onClick={status === "error" ? onDismiss : handleContinue}
              className="rounded-full w-full"
              data-ocid="guest_merge.confirm_button"
            >
              {status === "error"
                ? "Continue without merging"
                : "Start playing!"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
