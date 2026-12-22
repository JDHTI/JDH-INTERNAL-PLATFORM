"use client";

import { useEffect, useRef } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { isSyncing, type SyncRunBase } from "@/shared/hooks/use-sync-run";
import { errorMessage } from "@/shared/lib/api-client";

interface StartMutation<T> {
  mutate: (input: undefined, options: { onSuccess: (run: T) => void; onError: (failure: Error) => void }) => void;
  isPending: boolean;
}

/**
 * The button of a copy that runs in the background: it only queues the run, and the latest one is
 * followed while it lasts (`useSyncRun`). When the run started here ends, a toast says how it went.
 * Next to the button, the last finished run. Without `canManage`, only the text.
 */
export default function SyncControl<T extends SyncRunBase>({
  run,
  start,
  canManage,
  label,
  runningLabel,
  liveName,
  title,
  help,
  watching,
  last,
  failed,
  done,
}: {
  run: T | null;
  start: StartMutation<T>;
  canManage: boolean;
  /** «Sincronizar ventas». */
  label: string;
  /** «Sincronizando…»; a queued run always says «En cola». */
  runningLabel: string;
  /** What is announced to screen readers while it lasts: «Sincronización de ventas». */
  liveName: string;
  title?: string;
  /** Beside the button, for whoever has it. */
  help?: React.ReactNode;
  /** What whoever has no button reads while a run lasts. */
  watching?: string;
  /** The last finished run in words, or null to say nothing. */
  last: (run: T) => string | null;
  /** A failed run; it reads in the page until the next one, not only in a toast. */
  failed: (run: T) => string;
  /** The toasts for the end of a run started here. */
  done: { success: (run: T) => string; failure: (run: T) => string };
}) {
  const running = isSyncing(run?.status);
  // The run started from this button: only its end is announced.
  const startedHere = useRef<string | null>(null);

  useEffect(() => {
    if (!run || run.id !== startedHere.current || isSyncing(run.status)) return;
    startedHere.current = null;
    if (run.status === "failed") toast.error(done.failure(run), { duration: Infinity });
    else toast.success(done.success(run));
  }, [run, done]);

  const begin = () =>
    start.mutate(undefined, {
      onSuccess: (queued) => {
        startedHere.current = queued.id;
      },
      onError: (failure) => toast.error(errorMessage(failure), { duration: Infinity }),
    });

  const progress = running ? (run?.status === "queued" ? "En cola" : runningLabel) : null;
  const lastText = run?.finished_at ? last(run) : null;
  const failedText = run?.status === "failed" ? failed(run) : null;
  const watchingText = !canManage && running ? (watching ?? null) : null;

  if (!canManage && !lastText && !failedText && !watchingText) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {canManage && (
        <Button variant="outline" onClick={begin} disabled={running || start.isPending} title={title} className="max-md:h-11">
          {running || start.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
          {progress ?? label}
        </Button>
      )}
      {canManage && help}
      <span className="sr-only" aria-live="polite">
        {progress ? `${liveName}: ${progress}` : ""}
      </span>
      {watchingText && <span className="text-xs text-text-secondary">{watchingText}</span>}
      {lastText && <span className="text-xs text-text-secondary">{lastText}</span>}
      {failedText && (
        <span role="alert" className="text-xs text-danger">
          {failedText}
        </span>
      )}
    </div>
  );
}
