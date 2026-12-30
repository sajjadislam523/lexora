"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { Callout } from "./callout";

export type StartFailure = { ok: false; error: string; signedOut?: boolean };
export type StartResult = { ok: true; href: string } | StartFailure;

/**
 * Starts an attempt and opens its page, in the Writing and Reading Labs. Each press that gets through starts a new attempt, so a
 * second press is ignored until the first one fails. After a success the button stays busy until
 * the attempt's page replaces this one.
 */
export function StartAttemptButton({
  onStart,
  returnTo,
  label = "Start an attempt",
  variant = "default",
  children,
}: {
  /** Starts the attempt and says where it opens. Never throws. */
  onStart: () => Promise<StartResult>;
  /** Where to come back to after signing in again. */
  returnTo: string;
  label?: string;
  variant?: "default" | "outline";
  /** A control that comes first, in the same row. It stays usable while an attempt is starting. */
  children?: React.ReactNode;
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
    const result = await onStart();
    // The learner has gone to another page: leave them there. The attempt is on the dashboard.
    if (!mounted.current) return;
    if (result.ok) {
      router.push(result.href);
      // Next shows a visited page unchanged on Back. This makes it offer the new attempt instead.
      router.refresh();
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
      {/* One under the other on a phone: side by side, "Starting…" would fit where the label doesn't,
          and the button would jump while it works. */}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap">
        {children}
        <Button
          ref={button}
          type="button"
          size="lg"
          variant={variant}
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
            label
          )}
        </Button>
      </div>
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
