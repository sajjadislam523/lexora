import { AnswerComparison } from "@/features/speaking/answer-comparison";
import { CueCardPoints } from "@/features/speaking/cue-card-points";
import { EditAssessment } from "@/features/speaking/edit-assessment";
import { SpeakingTimers } from "@/features/speaking/speaking-timers";
import { ModelAnswers } from "@/components/model-answers/model-answers";
import { UsedExpressions } from "@/features/speaking/used-expressions";

import { Section, Specimen } from "./section";

const NOW = new Date("2026-12-27T12:00:00Z");
const answer = (number: number, days: number, words: number | null, rating: number | null) => ({
  id: `00000000-0000-4000-8000-00000000000${number}`,
  number,
  createdAt: new Date(NOW.getTime() - days * 86_400_000),
  durationSeconds: number === 1 ? 0 : 60 + number * 15,
  words,
  current: number === 3,
  fluencyRating: rating,
  vocabularyRating: rating,
  grammarRating: rating,
  pronunciationRating: rating,
});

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
      <Specimen
        title="Answers to one question"
        note="On a saved attempt, once there are two (§10.3j). The links lead to the Speaking Lab"
        bare
        className="max-w-reading"
      >
        <AnswerComparison
          now={NOW}
          hrefOf={() => "/speaking"}
          comparison={{
            answers: [answer(3, 0, 148, 6), answer(2, 3, 121, 6), answer(1, 9, null, null)],
            total: 3,
            previous: { number: 2, transcript: "I usually go there on Sundays, when it is quiet." },
          }}
        />
      </Specimen>
      <Specimen
        title="Expressions you used"
        note="On a saved attempt with a transcript (§10.3j)"
        bare
        className="max-w-reading"
      >
        <UsedExpressions
          found={{
            offered: 20,
            used: [
              {
                senseId: "public-transport",
                term: "public transport",
                meaning: "buses, trains and other vehicles that everyone can use",
                href: "/language/public-transport",
                times: 2,
                excerpt: {
                  text: "I usually go there by public transport, because it is cheap.",
                  start: 22,
                  end: 38,
                },
              },
            ],
          }}
        />
      </Specimen>
      <Specimen
        title="Model answers"
        note="On a saved attempt (§10.3j): Writing's section, without a band"
        bare
        className="max-w-reading space-y-8"
      >
        <ModelAnswers
          lab="speaking"
          headingId="sample-speaking-model-answers"
          answers={[
            {
              id: "sample",
              intro: "This answer gives a habit and an exception.",
              estimatedBand: null,
              status: "published",
              paragraphs: ["Most evenings, actually. Fridays are different, though."],
              notes: [
                {
                  id: "though",
                  phrase: "though",
                  kind: "linking",
                  note: "In speech, though often comes at the end.",
                  span: { paragraph: 0, start: 48, end: 54 },
                  link: null,
                },
              ],
            },
          ]}
        />
        <ModelAnswers lab="speaking" headingId="sample-speaking-model-answers-empty" answers={[]} />
      </Specimen>
    </Section>
  );
}
