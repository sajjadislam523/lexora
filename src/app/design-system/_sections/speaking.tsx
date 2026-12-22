import { CueCardPoints } from "@/features/speaking/cue-card-points";
import { EditAssessment } from "@/features/speaking/edit-assessment";
import { SpeakingTimers } from "@/features/speaking/speaking-timers";

import { Section, Specimen } from "./section";

export function SpeakingSection() {
  return (
    <Section
      id="speaking-lab"
      eyebrow="Components"
      title="Speaking Lab"
      description="A cue card’s points, the practice timers and the self-assessment. Sample data. The recorder, playback and transcription need a microphone and a real answer, so DESIGN.md §10.3i and §10.3j describe their states."
    >
      <Specimen title="Cue card" note="What a Part 2 card asks the learner to cover (§10.3i)">
        <CueCardPoints
          points={["where you went", "who you went with", "why you remember it well"]}
        />
      </Specimen>
      <Specimen
        title="Timers"
        note="Preparing and speaking; starting one pauses the other. These run (§10.3i)"
        bare
        className="max-w-reading"
      >
        <SpeakingTimers preparationSeconds={60} speakingSeconds={120} />
      </Specimen>
      <Specimen
        title="Transcript and self-assessment"
        note="Four of the learner’s own estimates, all or none (§10.3j). There is no attempt behind it, so saving here answers as for a missing attempt"
        bare
        className="max-w-reading"
      >
        <EditAssessment
          attemptId="00000000-0000-4000-8000-000000000000"
          saved={{
            ratings: {
              fluencyRating: 6,
              vocabularyRating: 6,
              grammarRating: 5,
              pronunciationRating: 7,
            },
            notes: "Pause less before the second point.",
            transcript: null,
          }}
        />
      </Specimen>
    </Section>
  );
}
