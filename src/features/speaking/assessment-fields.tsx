"use client";

import { useId, type RefObject } from "react";

import { fieldAria, FormField } from "@/components/lexora/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { SPEAKING_ATTEMPT_LIMITS } from "@/speaking/schema/vocabulary";
import {
  SPEAKING_BANDS,
  SPEAKING_CRITERIA,
  SPEAKING_CRITERION_GUIDE,
  type checkSpeakingChoices,
  type SpeakingChoices,
} from "@/speaking/self-assessment";

const NOTES_MAX = SPEAKING_ATTEMPT_LIMITS.notesChars;
const NOTES_MAX_TEXT = NOTES_MAX.toLocaleString("en-GB");
const TRANSCRIPT_MAX = SPEAKING_ATTEMPT_LIMITS.transcriptChars;
const TRANSCRIPT_MAX_TEXT = TRANSCRIPT_MAX.toLocaleString("en-GB");

/** The transcript, and the learner's own ratings and notes, for a new answer and a saved one (P11.7b). */
export function AssessmentFields({
  choices,
  onChange,
  problems,
  transcriptField,
}: {
  choices: SpeakingChoices;
  onChange: (choices: SpeakingChoices) => void;
  /** What the last press found wrong. Null until the learner has tried to save. */
  problems: Extract<ReturnType<typeof checkSpeakingChoices>, { ok: false }> | null;
  /** The transcript's own field, for the check that selects words in it. */
  transcriptField: RefObject<HTMLTextAreaElement | null>;
}) {
  const idBase = useId();
  const notesId = `${idBase}-notes`;
  const notesError = problems?.notesTooLong
    ? `Shorten your notes to ${NOTES_MAX_TEXT} characters.`
    : undefined;
  const transcriptId = `${idBase}-transcript`;
  const transcriptError = problems?.transcriptTooLong
    ? `Shorten your transcript to ${TRANSCRIPT_MAX_TEXT} characters.`
    : undefined;
  return (
    <div className="space-y-5">
      <FormField
        id={transcriptId}
        label="Transcript (optional)"
        hint={`What you said. You can edit it. Up to ${TRANSCRIPT_MAX_TEXT} characters.`}
        error={transcriptError}
      >
        <Textarea
          ref={transcriptField}
          id={transcriptId}
          name="transcript"
          rows={4}
          maxLength={TRANSCRIPT_MAX}
          value={choices.transcript}
          onChange={(event) => onChange({ ...choices, transcript: event.target.value })}
          {...fieldAria(transcriptId, transcriptError, true)}
        />
      </FormField>
      <fieldset className="space-y-4">
        <legend className="type-label text-foreground">Rate yourself (optional)</legend>
        <p className="type-caption text-muted-foreground">
          Your own estimates from 1 to 9, not an official score. Rate all four, or none.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {SPEAKING_CRITERIA.map((criterion) => {
            const { name, looksAt } = SPEAKING_CRITERION_GUIDE[criterion];
            const id = `${idBase}-${criterion}`;
            const error = problems?.missing.includes(criterion)
              ? `Choose a band for ${name}, or clear the others.`
              : undefined;
            return (
              <FormField key={criterion} id={id} label={name} hint={looksAt} error={error}>
                <NativeSelect
                  id={id}
                  name={criterion}
                  value={choices.ratings[criterion]}
                  onChange={(event) =>
                    onChange({
                      ...choices,
                      ratings: { ...choices.ratings, [criterion]: event.target.value },
                    })
                  }
                  {...fieldAria(id, error, true)}
                >
                  <option value="">Not rated</option>
                  {SPEAKING_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {band}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            );
          })}
        </div>
      </fieldset>
      <FormField
        id={notesId}
        label="Notes (optional)"
        hint={`What you’d do differently next time, for example. Up to ${NOTES_MAX_TEXT} characters.`}
        error={notesError}
      >
        <Textarea
          id={notesId}
          name="notes"
          rows={3}
          maxLength={NOTES_MAX}
          value={choices.notes}
          onChange={(event) => onChange({ ...choices, notes: event.target.value })}
          {...fieldAria(notesId, notesError, true)}
        />
      </FormField>
    </div>
  );
}
