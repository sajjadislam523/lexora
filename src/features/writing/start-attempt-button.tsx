"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Callout } from "@/components/lexora/callout";
import { Button } from "@/components/ui/button";

import { startAttempt, type StartFailure } from "./start-attempt";

/**
 * Starts an attempt and opens its page. Each press that gets through starts a new attempt, so a
 * second press is ignored until the first one fails. After a success the button stays busy until
 * the attempt's page replaces this one.
 */
export function StartAttemptButton({
  promptId,
  returnTo,
}: {
  promptId: string;
  /** Where to come back to after signing in again. */
  returnTo: string;
}) {
  const router = useRouter();
  const button = useRef<HTMLButtonElement>(null);
  // Two clicks can arrive before React disables the button.
  const busy = useRef(false);
  const mounted = useRef(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<StartFailure | null>(null);

  async function start() {
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    setPending(true);
    const result = await startAttempt(promptId);
    // The learner has gone to another page: leave them there. The attempt is on the dashboard.
    if (!mounted.current) return;
    if (result.ok) {
      router.push(result.href);
      return;
    }
    busy.current = false;
    setFailure(result);
    setPending(false);
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // Disabling the button dropped keyboard focus. Give it back, unless the learner moved on.
    if (failure && document.activeElement === document.body) button.current?.focus();
  }, [failure]);

  return (
    <div className="space-y-3">
      <Button
        ref={button}
        type="button"
        size="lg"
        onClick={start}
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? (
          <>
            <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden />
            Starting…
          </>
        ) : (
          "Start an attempt"
        )}
      </Button>
      <p role="status" className="sr-only">
        {pending ? "Starting your attempt" : ""}
      </p>
      {failure ? (
        <Callout role="alert" tone="danger" title={failure.error}>
          {failure.signedOut ? (
            <Link
              href={`/sign-in?next=${returnTo}`}
              className="rounded-xs type-label text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sign in
            </Link>
          ) : null}
        </Callout>
      ) : null}
    </div>
  );
}
