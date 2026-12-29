import { type DraftKeeper, openDraft as open } from "@/lib/draft-keeper";

import { saveDraft } from "./save-draft";

/** The drafts this tab keeps (src/lib/draft-keeper.ts), saved as Writing drafts. */
export {
  forgetDraft,
  keptDraft,
  refreshAfterChange,
  type DraftKeeper,
  type SettledDraft,
} from "@/lib/draft-keeper";

/** The attempt's draft, saved to /api/writing/attempts/[id] with the attempt's writing time. */
export const openDraft = (
  id: string,
  stored: { draft: string; revision: number },
  elapsedSeconds: () => number,
): DraftKeeper => open(id, stored, saveDraft, elapsedSeconds);
