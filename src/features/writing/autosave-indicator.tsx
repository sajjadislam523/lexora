import { AutosaveIndicator, type StoppedTexts } from "@/components/lexora/autosave-indicator";

import { attemptHref } from "./attempt-presentation";

const STOPPED: StoppedTexts = {
  signed_out: {
    title: "Your session ended",
    text: "Your latest changes aren’t saved. Sign in again in a new tab, then come back here and your text will be saved.",
  },
  conflict: {
    title: "A newer version was saved somewhere else",
    text: "This attempt was changed in another tab or on another device, so saving has stopped here. Open the saved version in a new tab and copy across anything you want to keep. Reloading this page replaces your text with the saved version.",
  },
  finished: {
    title: "This attempt is finished",
    text: "It can’t be changed any more, so your latest changes aren’t saved. Copy them if you want to keep them.",
  },
  not_found: {
    title: "This attempt can’t be saved",
    text: "It may have been deleted, or you may be signed in to another account. Copy your text if you want to keep it.",
  },
  refused: {
    title: "Your text can’t be saved right now",
    text: "Something went wrong on our side. Copy your text to keep it, then reload the page.",
  },
};

/** Whether the learner's text is saved, under the editor's field (P9.6c). */
export function WritingAutosaveIndicator({
  attemptId,
  ...props
}: Omit<
  React.ComponentProps<typeof AutosaveIndicator>,
  "newText" | "stoppedTexts" | "savedHref" | "labHref"
> & { attemptId: string }) {
  return (
    <AutosaveIndicator
      {...props}
      newText="Saves as you write"
      stoppedTexts={STOPPED}
      savedHref={attemptHref(attemptId)}
      labHref="/writing"
    />
  );
}
