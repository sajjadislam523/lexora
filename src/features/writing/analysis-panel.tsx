"use client";

import { useCallback, useSyncExternalStore } from "react";

import { CheckPanel } from "@/components/analysis/check-panel";
import {
  FINISHED_ANSWER_ID,
  fieldText,
  scrollFieldTo,
  selectInField,
  selectInParagraph,
} from "@/components/analysis/show-place";
import type { Occurrence } from "@/writing/analysis/linkers";

import { keptDraft } from "./draft-keeper";

/** The writing check (P10.5a) on an attempt. It reads the text this tab holds, saved or not. */
export function AnalysisPanel({
  attemptId,
  finishedText,
}: {
  attemptId: string;
  /** The stored text of an attempt that can't be edited; null while it can be. */
  finishedText: string | null;
}) {
  const subscribe = useCallback(
    (listener: () => void) => keptDraft(attemptId)?.subscribe(listener) ?? (() => {}),
    [attemptId],
  );
  const readText = () => fieldText(finishedText ?? keptDraft(attemptId)?.read().text ?? "");
  const current = useSyncExternalStore(subscribe, readText, () => null);

  function show(place: Occurrence) {
    const field = document.getElementById(finishedText === null ? "answer" : FINISHED_ANSWER_ID);
    if (field instanceof HTMLTextAreaElement) {
      if (selectInField(field, place)) scrollFieldTo(field, place.start);
    } else {
      selectInParagraph(field, place);
    }
  }

  return (
    <CheckPanel
      what="writing"
      headingId="analysis-title"
      readText={readText}
      current={current}
      onShow={show}
      showLabel={finishedText === null ? "Show in draft" : "Show in answer"}
    >
      Finds common mistakes that Lexora knows, linking words and the words you repeat. It isn’t a
      full grammar check, it gives no score, and it never changes your answer.
    </CheckPanel>
  );
}
