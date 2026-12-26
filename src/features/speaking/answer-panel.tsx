"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type RefObject,
} from "react";

import { Callout } from "@/components/lexora/callout";
import { focusFirstInvalid } from "@/components/lexora/form-field";
import { Button } from "@/components/ui/button";
import {
  addToTranscript,
  checkSpeakingChoices,
  NO_SPEAKING_CHOICES,
  type SpeakingChoices,
} from "@/speaking/self-assessment";

import { AssessmentFields } from "./assessment-fields";
import { attemptHref } from "./attempt-presentation";
import { saveAttempt, type SaveFailure } from "./attempt-requests";
import { leaveRecorder, NOT_RECORDING, openRecorder, type Recorder } from "./recorder";
import { RecorderControls, RecorderPlaceholder, RecorderSection } from "./recorder-panel";
import { SaveProblem } from "./save-problem";
import { createTranscriber, type Transcriber } from "./transcriber";
import { TranscriptCheck } from "./transcript-check";
import { TranscriptionPanel } from "./transcription-panel";

const noSubscription = () => () => {};
const notRecording = () => NOT_RECORDING;

const STORAGE_PROBLEM = {
  full: "This browser has no room left for the recording. Free some space on this device and try again, or save the attempt without it.",
  unavailable:
    "This browser can’t keep recordings, which can happen in a private window. You can save the attempt without it.",
};

/**
 * Record, transcribe, rate, save and check an answer (P11.5–P11.9, SPEC S3, S5, S6; Phase 22). Every
 * part is optional. Saving opens the attempt's own page, where the recording plays back.
 */
export function AnswerPanel({ learnerId, questionId }: { learnerId: string; questionId: string }) {
  // Until React takes over, the button waits.
  const recorder = useSyncExternalStore(
    noSubscription,
    () => openRecorder(learnerId, questionId),
    () => null,
  );
  const [choices, setChoices] = useState(NO_SPEAKING_CHOICES);
  const [pending, setPending] = useState(false);
  const transcriptField = useRef<HTMLTextAreaElement>(null);
  /** The choices as they are now: phrases can arrive faster than React renders. */
  const latest = useRef(choices);
  function change(next: SpeakingChoices) {
    latest.current = next;
    setChoices(next);
  }
  const addPhrase = useEffectEvent((phrase: string) => {
    const transcript = addToTranscript(latest.current.transcript, phrase);
    if (transcript !== null) change({ ...latest.current, transcript });
    return transcript !== null;
  });
  // Starting and stopping go through one object for the page's life; leaving it stops listening.
  const [transcriber] = useState(() => createTranscriber());
  useEffect(() => {
    transcriber.onPhrase(addPhrase);
    return () => transcriber.abort();
  }, [transcriber]);
  return (
    <>
      <RecorderSection>
        {recorder ? (
          <RecorderControls
            recorder={recorder}
            locked={pending}
            onLeave={() => leaveRecorder(learnerId, questionId)}
          />
        ) : (
          <RecorderPlaceholder />
        )}
      </RecorderSection>
      <TranscriptionPanel transcriber={transcriber} locked={pending} />
      <SaveForm
        recorder={recorder}
        transcriber={transcriber}
        questionId={questionId}
        choices={choices}
        onChange={change}
        pending={pending}
        onPending={setPending}
        transcriptField={transcriptField}
      />
      <TranscriptCheck
        transcript={choices.transcript}
        field={transcriptField}
        saving={pending}
        isTranscribing={() => transcriber.read().phase !== "idle"}
      />
    </>
  );
}

function SaveForm({
  recorder,
  transcriber,
  questionId,
  choices,
  onChange,
  pending,
  onPending,
  transcriptField,
}: {
  recorder: Recorder | null;
  transcriber: Transcriber;
  questionId: string;
  choices: SpeakingChoices;
  onChange: (choices: SpeakingChoices) => void;
  pending: boolean;
  onPending: (pending: boolean) => void;
  transcriptField: RefObject<HTMLTextAreaElement | null>;
}) {
  const router = useRouter();
  const { state, audio } = useSyncExternalStore(
    recorder?.subscribe ?? noSubscription,
    recorder?.read ?? notRecording,
    notRecording,
  );
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  // Two presses can arrive before React shows the button as busy.
  const busy = useRef(false);
  const mounted = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const checked = checkSpeakingChoices(choices);
  const recording = ["requesting", "recording", "stopping"].includes(state.phase);

  async function save(withRecording: boolean) {
    if (busy.current || !recorder) return;
    if (!checked.ok) {
      setFailure(null);
      setShowErrors(true);
      focusFirstInvalid(form.current);
      return;
    }
    if (recording) {
      setFailure({ ok: false, error: "Stop the recording first, then save." });
      return;
    }
    if (transcriber.read().phase !== "idle") {
      setFailure({ ok: false, error: "Stop the transcription first, then save." });
      return;
    }
    busy.current = true;
    onPending(true);
    setFailure(null);
    const result = await saveAttempt(questionId, withRecording ? audio : null, checked.body);
    // Saved, so this tab needs no copy, wherever the learner is now. One made meanwhile stays.
    if (result.ok && audio && recorder.read().audio === audio) recorder.discard();
    if (!mounted.current) return;
    if (result.ok) {
      router.push(attemptHref(result.id));
      // Back and the lists would otherwise show pages from before the attempt.
      router.refresh();
      return;
    }
    busy.current = false;
    onPending(false);
    setFailure(result);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save(true);
  }

  return (
    <section aria-labelledby="save-title" className="space-y-3">
      <div className="space-y-1">
        <h2 id="save-title" className="type-heading text-foreground">
          Save your attempt
        </h2>
        <p className="type-caption text-muted-foreground">
          With or without a recording. You can change what you write here later.
        </p>
      </div>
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
            onChange={onChange}
            problems={showErrors && !checked.ok ? checked : null}
            transcriptField={transcriptField}
          />
        </fieldset>
        {failure?.storage ? (
          <Callout tone="warning" role="alert" title="The recording couldn’t be kept">
            <p>{STORAGE_PROBLEM[failure.storage]}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void save(false)}
            >
              Save without the recording
            </Button>
          </Callout>
        ) : failure ? (
          <SaveProblem failure={failure} />
        ) : null}
        <Button type="submit" disabled={!recorder} aria-disabled={pending || undefined}>
          {pending ? (
            <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden />
          ) : null}
          {pending ? "Saving…" : "Save attempt"}
        </Button>
      </form>
    </section>
  );
}
