"use client";

import { useEffect, useState } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { AudioPlayback } from "./audio-playback";
import { readAudio } from "./audio-store";

type Found = "loading" | "missing" | "unavailable" | { url: string };

/**
 * An attempt's recording, from this browser (P11.8, P11.6b). It is only ever here: another browser,
 * another device or cleared data doesn't have it, and the rest of the attempt works without it.
 */
export function AttemptRecording({ audioKey, seconds }: { audioKey: string; seconds: number }) {
  const [found, setFound] = useState<Found>("loading");
  /** Goes up to read again. */
  const [read, setRead] = useState(0);

  useEffect(() => {
    let current = true;
    let url: string | undefined;
    void readAudio(audioKey).then((result) => {
      if (!current) return;
      if (result.status === "found") url = URL.createObjectURL(result.blob);
      setFound(url ? { url } : result.status === "missing" ? "missing" : "unavailable");
    });
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [audioKey, read]);

  if (found === "loading") {
    return (
      <div role="status">
        <span className="sr-only">Loading your recording…</span>
        <Skeleton className="h-14 w-full rounded-lg" />
      </div>
    );
  }
  if (found === "missing") {
    return (
      <Callout title="This recording isn’t in this browser">
        Recordings stay in the browser that made them. It may be on another browser or device, or
        this browser’s data may have been cleared. Everything else you saved is still here.
      </Callout>
    );
  }
  if (found === "unavailable") {
    return (
      <Callout tone="warning" title="This browser can’t open the recording">
        <p>It may be in a private window, or short of space. Everything else you saved is here.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => {
            setFound("loading");
            setRead(read + 1);
          }}
        >
          Try again
        </Button>
      </Callout>
    );
  }
  return <AudioPlayback url={found.url} label="Your recording" seconds={seconds} />;
}
