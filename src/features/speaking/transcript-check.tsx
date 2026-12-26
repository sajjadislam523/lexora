"use client";

import type { RefObject } from "react";

import { CheckPanel } from "@/components/analysis/check-panel";
import { fieldText, scrollFieldTo, selectInField } from "@/components/analysis/show-place";
import type { Occurrence } from "@/writing/analysis/linkers";

/**
 * The writing check on what the learner said (Phase 22), for a new answer and a saved one. It reads
 * the transcript as it is in the form, saved or not. Browsers rarely write punctuation, and the
 * check needs it to see where a sentence starts, so it says that it finds less without it.
 */
export function TranscriptCheck({
  transcript,
  field,
  saving,
  isTranscribing,
}: {
  transcript: string;
  /** The form's transcript field. */
  field: RefObject<HTMLTextAreaElement | null>;
  /** While a save is pending the field is disabled, so nothing in it can be selected. */
  saving: boolean;
  /** Whether words may still be added by the browser. A saved attempt has no transcription. */
  isTranscribing?: () => boolean;
}) {
  const text = fieldText(transcript);

  function show(place: Occurrence) {
    if (field.current && selectInField(field.current, place)) {
      scrollFieldTo(field.current, place.start);
    }
  }

  return (
    <CheckPanel
      what="transcript"
      headingId="transcript-check-title"
      readText={() => text}
      current={text}
      // The places found would be out of date as soon as the next words come.
      notNow={() => (isTranscribing?.() ? "Stop the transcription first, then check." : null)}
      onShow={saving ? undefined : show}
      showLabel="Show in transcript"
    >
      Finds common mistakes that Lexora knows, linking words and the words you repeat. It isn’t a
      full grammar check, it gives no score, and it never changes your transcript. It finds more if
      you add full stops and commas. Your browser may also have misheard you, so compare what it
      finds with what you said. Checking sends the transcript to Lexora, which doesn’t store it.
    </CheckPanel>
  );
}
