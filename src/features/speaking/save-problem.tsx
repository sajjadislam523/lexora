import { Callout } from "@/components/lexora/callout";

import type { RequestFailure } from "./attempt-requests";

/** Why a save didn't work. Signing in opens a new tab, so what the learner entered stays. */
export function SaveProblem({ failure }: { failure: RequestFailure }) {
  return (
    <Callout tone="danger" title="Not saved" role="alert">
      <p>{failure.error}</p>
      {failure.signedOut ? (
        <a
          href="/sign-in?next=/speaking"
          target="_blank"
          className="mt-3 inline-block rounded-xs type-label text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sign in<span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : null}
    </Callout>
  );
}
