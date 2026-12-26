"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { Callout } from "@/components/lexora/callout";
import { fieldAria, focusFirstInvalid, FormField } from "@/components/lexora/form-field";
import { NewTabLink } from "@/components/lexora/new-tab-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { daysAgo } from "@/learning/days-ago";
import { CRITERIA, criterionGuide, type Criterion } from "@/writing/criteria";
import type { WritingTaskType } from "@/writing/schema/vocabulary";
import {
  BAND_CHOICES,
  checkChoices,
  mergeAssessments,
  NO_CHOICES,
  NOTES_MAX_CHARS,
  type AssessmentChoices,
  type SavedAssessment,
} from "@/writing/self-assessment";

import { refreshAfterChange } from "./draft-keeper";
import { saveAssessment, type SaveAssessmentFailure } from "./save-assessment";

/**
 * The learner rates their own answer on the four criteria (P10.7b), for an attempt in progress or a
 * completed one, and sees their earlier ratings, newest first. Every rating is their own estimate:
 * no average, no overall band, never an official score.
 *
 * A failed save keeps the choices. A saved one is added from the server's answer and announced, and
 * the pages Next remembers are refreshed (now, or once the learner leaves the editor), so Back and
 * the history show it. Saving never touches the draft.
 */
export function SelfAssessment({
  attemptId,
  taskType,
  assessments,
  now,
  canAssess,
  headingId = "self-assessment-title",
}: {
  attemptId: string;
  taskType: WritingTaskType;
  /** Newest first; null when they couldn't be read. */
  assessments: SavedAssessment[] | null;
  /** When the page was read, ISO 8601: "saved 3 days ago" is counted from it. */
  now: string;
  /** False for an archived attempt: its ratings show, but no new one can be added. */
  canAssess: boolean;
  /** Unique on the page; only the design system shows this section twice. */
  headingId?: string;
}) {
  const router = useRouter();
  const idBase = useId();
  const [choices, setChoices] = useState<AssessmentChoices>(NO_CHOICES);
  const [added, setAdded] = useState<SavedAssessment[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<SaveAssessmentFailure | null>(null);
  const [announcement, setAnnouncement] = useState("");
  // Two presses can arrive before React disables the button.
  const busy = useRef(false);
  const mounted = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const checked = checkChoices(choices);
  const missing =
    showErrors && !checked.ok ? new Set<Criterion>(checked.missing) : new Set<Criterion>();
  const shown = mergeAssessments(assessments ?? [], added);
  const notesError =
    showErrors && !checked.ok && checked.notesTooLong
      ? `Shorten your notes to ${NOTES_MAX_CHARS.toLocaleString("en-GB")} characters.`
      : undefined;
  const fieldId = (name: string) => `${idBase}-${name}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    setAnnouncement("");
    if (!checked.ok) {
      setFailure(null);
      setShowErrors(true);
      focusFirstInvalid(form.current);
      return;
    }
    busy.current = true;
    setPending(true);
    setFailure(null);
    const result = await saveAssessment(attemptId, checked.body);
    busy.current = false;
    if (!mounted.current) return;
    setPending(false);
    if (!result.ok) {
      setFailure(result);
      return;
    }
    setAdded((earlier) => [result.assessment, ...earlier]);
    setChoices(NO_CHOICES);
    setShowErrors(false);
    setAnnouncement("Assessment saved. It’s first in your assessments below.");
    refreshAfterChange(() => router.refresh());
  }

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3">
      <h2 id={headingId} className="type-subheading text-foreground">
        Assess your answer
      </h2>
      <p className="type-caption text-muted-foreground">
        Rate your answer on each criterion. Every rating is your own estimate, not an official
        score, and saving one never changes your answer.
      </p>
      {canAssess ? (
        <Card>
          <CardContent>
            <form ref={form} noValidate onSubmit={submit} className="space-y-5">
              {CRITERIA.map((criterion) => {
                const guide = criterionGuide(criterion, taskType);
                const id = fieldId(criterion);
                const error = missing.has(criterion)
                  ? `Choose a band for ${guide.name}.`
                  : undefined;
                return (
                  <div key={criterion} className="space-y-2">
                    <FormField id={id} label={guide.name} hint={guide.looksAt} error={error}>
                      <NativeSelect
                        id={id}
                        name={criterion}
                        value={choices.ratings[criterion]}
                        onChange={(event) => {
                          const value = event.target.value;
                          setChoices((current) => ({
                            ...current,
                            ratings: { ...current.ratings, [criterion]: value },
                          }));
                        }}
                        {...fieldAria(id, error, true)}
                      >
                        <option value="">Choose a band</option>
                        {BAND_CHOICES.map((band) => (
                          <option key={band} value={band}>
                            {band}
                          </option>
                        ))}
                      </NativeSelect>
                    </FormField>
                    <details>
                      <summary className="w-fit cursor-pointer rounded-xs type-caption text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                        What each band looks like for {guide.name}
                      </summary>
                      <dl className="mt-2 space-y-2 border-l-2 border-border pl-3">
                        {guide.bands.map((group) => (
                          <div key={group.from}>
                            <dt className="type-label text-foreground">
                              Bands {group.from}–{group.to}
                            </dt>
                            <dd className="type-caption text-muted-foreground">
                              {group.description}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </div>
                );
              })}
              <FormField
                id={fieldId("notes")}
                label="Notes (optional)"
                hint={`What you’d work on next time, for example. Up to ${NOTES_MAX_CHARS.toLocaleString("en-GB")} characters.`}
                error={notesError}
              >
                <Textarea
                  id={fieldId("notes")}
                  name="notes"
                  rows={3}
                  maxLength={NOTES_MAX_CHARS}
                  value={choices.notes}
                  onChange={(event) => {
                    const notes = event.target.value;
                    setChoices((current) => ({ ...current, notes }));
                  }}
                  {...fieldAria(fieldId("notes"), notesError, true)}
                />
              </FormField>
              {failure ? (
                <Callout tone="danger" title="Not saved" role="alert">
                  <p>{failure.error}</p>
                  {failure.signedOut ? (
                    <div className="mt-3">
                      {/* A new tab, so text not yet saved in the editor stays. */}
                      <NewTabLink href="/sign-in?next=/writing">Sign in</NewTabLink>
                    </div>
                  ) : null}
                </Callout>
              ) : null}
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" aria-disabled={pending || undefined}>
                  {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
                  {pending ? "Saving…" : "Save assessment"}
                </Button>
                <p role="status" className="type-label text-foreground empty:sr-only">
                  {announcement}
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="type-body text-muted-foreground">
          This attempt is archived, so it can’t be assessed.
        </p>
      )}
      {assessments === null ? (
        <Callout tone="warning" title="Your earlier assessments aren’t available right now">
          <p>
            {canAssess ? "You can still save a new one. " : ""}Reload the page later to see them.
          </p>
        </Callout>
      ) : null}
      {shown.length > 0 ? (
        <AssessmentList assessments={shown} taskType={taskType} now={now} />
      ) : assessments !== null ? (
        <p className="type-body text-muted-foreground">You haven’t assessed this attempt yet.</p>
      ) : null}
    </section>
  );
}

/** The learner's ratings, newest first, numbered from the first they saved. */
function AssessmentList({
  assessments,
  taskType,
  now,
}: {
  assessments: SavedAssessment[];
  taskType: WritingTaskType;
  now: string;
}) {
  return (
    <div className="space-y-3">
      <h3 className="type-label text-foreground">Your assessments</h3>
      <ol className="space-y-3">
        {assessments.map((assessment, index) => (
          <li key={assessment.id}>
            <Card>
              <CardContent className="space-y-3">
                <div>
                  <p className="type-label text-foreground">
                    Assessment {assessments.length - index}
                    {index === 0 ? " (latest)" : ""}
                  </p>
                  <p className="type-caption text-muted-foreground">
                    Saved {daysAgo(new Date(assessment.createdAt), new Date(now))} · your own
                    estimates
                  </p>
                </div>
                <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                  {CRITERIA.map((criterion) => (
                    <div key={criterion} className="flex items-baseline justify-between gap-3">
                      <dt className="type-body text-muted-foreground">
                        {criterionGuide(criterion, taskType).name}
                      </dt>
                      <dd className="type-body text-foreground tabular-nums">
                        {assessment.ratings[criterion]}
                      </dd>
                    </div>
                  ))}
                </dl>
                {assessment.notes ? (
                  <p className="type-body wrap-break-word whitespace-pre-wrap text-foreground">
                    {assessment.notes}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}
