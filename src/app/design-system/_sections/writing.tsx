import { TaskOneVisual } from "@/components/lexora/task-one-visual";
import { AnalysisResults } from "@/components/analysis/analysis-results";
import { AttemptStatus } from "@/features/writing/attempt-status";
import { ModelAnswers } from "@/components/model-answers/model-answers";
import { AnswerComparison } from "@/features/writing/answer-comparison";
import { SelfAssessment } from "@/features/writing/self-assessment";
import { WordCountIndicator } from "@/features/writing/word-count-indicator";

import {
  SAMPLE_ANALYSIS,
  SAMPLE_ANALYSIS_TEXT,
  SAMPLE_ASSESSMENTS,
  SAMPLE_ASSESSMENTS_NOW,
  SAMPLE_CHARTS,
  SAMPLE_MODEL_ANSWER,
  SAMPLE_VISUALS,
} from "../_fixtures";
import { Section, Specimen } from "./section";

export function WritingSection() {
  return (
    <Section
      id="writing-lab"
      eyebrow="Components"
      title="Writing Lab"
      description="The attempt’s status, the word count and Task 1 visuals drawn from a prompt’s data. Sample data: every place and figure here is invented. The timer and the saving line depend on a live attempt, so DESIGN.md §10.3d describes their states."
    >
      <Specimen
        title="Attempt status"
        note="A pill with a dot and words, never colour alone (§9.6, §10.3a)"
      >
        <div className="flex flex-wrap gap-3">
          <AttemptStatus status="draft" />
          <AttemptStatus status="completed" />
        </div>
      </Specimen>
      <Specimen
        title="Word count"
        note="Empty, below the task’s minimum, and the minimum reached, stated without praise (§10.3d)"
      >
        <div className="space-y-2">
          <WordCountIndicator count={0} minimum={250} />
          <WordCountIndicator count={180} minimum={250} />
          <WordCountIndicator count={262} minimum={250} />
        </div>
      </Specimen>
      <Specimen
        title="Writing check"
        note="Common mistakes, then linkers by what they do, then repeated words; mistakes and a linker used often are open at first. Then nothing found (§9.17). Sample data"
        bare
        className="max-w-reading space-y-8"
      >
        <AnalysisResults text={SAMPLE_ANALYSIS_TEXT} analysis={SAMPLE_ANALYSIS} />
        <AnalysisResults text="" analysis={{ mistakes: [], linkers: [], repeated: [] }} />
      </Specimen>
      <Specimen
        title="Self-assessment"
        note="Four of the learner’s own estimates, then earlier ones, newest first (§10.3d). Sample data: there is no attempt behind it, so saving here answers as for a missing attempt"
        bare
        className="max-w-reading space-y-8"
      >
        <SelfAssessment
          attemptId="00000000-0000-4000-8000-000000000000"
          taskType="task_1"
          assessments={SAMPLE_ASSESSMENTS}
          now={SAMPLE_ASSESSMENTS_NOW}
          canAssess
          headingId="sample-self-assessment"
        />
        <SelfAssessment
          attemptId="00000000-0000-4000-8000-000000000000"
          taskType="task_2"
          assessments={null}
          now={SAMPLE_ASSESSMENTS_NOW}
          canAssess={false}
          headingId="sample-self-assessment-archived"
        />
      </Specimen>
      <Specimen
        title="Answers to one prompt"
        note="On a completed attempt, once there are two (§10.3d). The links lead to the Writing Lab"
        bare
        className="max-w-reading"
      >
        <AnswerComparison
          taskType="task_2"
          now={new Date(SAMPLE_ASSESSMENTS_NOW)}
          hrefOf={() => "/writing"}
          comparison={{
            total: 2,
            answers: [2, 1].map((number) => ({
              id: `sample-${number}`,
              number,
              completedAt: new Date(
                new Date(SAMPLE_ASSESSMENTS_NOW).getTime() - (3 - number) * 432_000_000,
              ),
              elapsedSeconds: number === 1 ? 45 : 9_300,
              wordCount: number === 1 ? 231 : 268,
              ratings:
                number === 1
                  ? null
                  : {
                      taskAchievementResponse: 6,
                      coherenceCohesion: 7,
                      lexicalResource: 6,
                      grammarAccuracy: 6,
                    },
              current: number === 2,
            })),
            previous: {
              number: 1,
              draft: "Many people now work from home.\n\nThis has two benefits.",
            },
          }}
        />
      </Specimen>
      <Specimen
        title="Model answers"
        note="Closed at first; open one to see its marked phrases and notes (§10.3d)"
        bare
        className="max-w-reading space-y-8"
      >
        <ModelAnswers answers={[SAMPLE_MODEL_ANSWER]} headingId="sample-model-answers" />
        <ModelAnswers answers={[]} headingId="sample-model-answers-empty" />
      </Specimen>
      {[...SAMPLE_CHARTS, ...SAMPLE_VISUALS].map(({ name, note, visual }) => (
        <Specimen key={name} title={name} note={note}>
          <TaskOneVisual visual={visual} className="max-w-reading" />
        </Specimen>
      ))}
    </Section>
  );
}
