"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { focusFirstInvalid } from "@/components/lexora/form-field";
import { Button } from "@/components/ui/button";
import { checkSpeakingChoices, choicesOf, type SpeakingRatings } from "@/speaking/self-assessment";

import { AssessmentFields } from "./assessment-fields";
import { updateAttempt, type RequestFailure } from "./attempt-requests";
import { SaveProblem } from "./save-problem";
import { TranscriptCheck } from "./transcript-check";

/**
 * The transcript, ratings and notes of a saved attempt, which they can change (P11.7b, P11.8), and
 * the check of the transcript as it is in the form (Phase 22).
 */
export function EditAssessment({
  attemptId,
  saved,
}: {
  attemptId: string;
  saved: { ratings: SpeakingRatings | null; notes: string | null; transcript: string | null };
}) {
  const router = useRouter();
  const [choices, setChoices] = useState(() => choicesOf(saved));
  const [showErrors, setShowErrors] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<RequestFailure | null>(null);
  const [announcement, setAnnouncement] = useState("");
  // Two presses can arrive before React shows the button as busy.
  const busy = useRef(false);
  const mounted = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const transcriptField = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const checked = checkSpeakingChoices(choices);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    setAnnouncement("");
    setFailure(null);
    if (!checked.ok) {
      setShowErrors(true);
      focusFirstInvalid(form.current);
      return;
    }
    busy.current = true;
    setPending(true);
    const result = await updateAttempt(attemptId, checked.body);
    busy.current = false;
    if (!mounted.current) return;
    setPending(false);
    if (!result.ok) return setFailure(result);
    setShowErrors(false);
    setAnnouncement("Changes saved.");
    // The history would otherwise show the old estimates on Back.
    router.refresh();
  }

  return (
    <>
      <section aria-labelledby="assessment-title" className="space-y-3">
        <h2 id="assessment-title" className="type-heading text-foreground">
          Transcript and self-assessment
        </h2>
        <form
          ref={form}
          noValidate
          onSubmit={submit}
          className="space-y-5 rounded-lg border border-border bg-card p-5"
        >
          {/* What is being saved can't change until the answer comes. */}
          <fieldset disabled={pending} className="min-w-0">
            <AssessmentFields
              choices={choices}
              onChange={(next) => {
                setAnnouncement("");
                setChoices(next);
              }}
              problems={showErrors && !checked.ok ? checked : null}
              transcriptField={transcriptField}
            />
          </fieldset>
          {failure ? <SaveProblem failure={failure} /> : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" aria-disabled={pending || undefined}>
              {pending ? (
                <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden />
              ) : null}
              {pending ? "Saving…" : "Save changes"}
            </Button>
            <p role="status" className="type-label text-foreground empty:sr-only">
              {announcement}
            </p>
          </div>
        </form>
      </section>
      <TranscriptCheck transcript={choices.transcript} field={transcriptField} saving={pending} />
    </>
  );
}
