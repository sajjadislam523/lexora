"use client";

import { durationText } from "./question-library";

/**
 * Plays a recording with the browser's own player, which works with a keyboard and a screen reader.
 *
 * Chrome writes recordings without their length, so its player can't show or move along one until
 * it has read to the end. Asking for a time far past the end makes it read the file; then the
 * player goes back to the start.
 */
export function AudioPlayback({
  url,
  label,
  seconds,
}: {
  url: string;
  label: string;
  seconds: number;
}) {
  return (
    <figure className="space-y-1">
      <figcaption className="type-caption text-muted-foreground">
        {label} · {durationText(seconds)}
      </figcaption>
      {/* A learner's own spoken answer has no captions; its transcript is optional (P11.9). */}
      <audio
        controls
        src={url}
        aria-label={label}
        className="w-full"
        onLoadedMetadata={({ currentTarget: player }) => {
          if (player.duration !== Infinity) return;
          player.addEventListener("durationchange", () => (player.currentTime = 0), { once: true });
          player.currentTime = Number.MAX_SAFE_INTEGER;
        }}
      />
    </figure>
  );
}
