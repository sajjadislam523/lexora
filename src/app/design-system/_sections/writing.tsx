import { TaskOneVisual } from "@/components/lexora/task-one-visual";

import { SAMPLE_CHARTS, SAMPLE_VISUALS } from "../_fixtures";
import { Section, Specimen } from "./section";

export function WritingSection() {
  return (
    <Section
      id="writing-lab"
      eyebrow="Components"
      title="Writing Lab"
      description="Task 1 visuals, drawn from a prompt’s data. Sample data: every place and figure here is invented."
    >
      {[...SAMPLE_CHARTS, ...SAMPLE_VISUALS].map(({ name, note, visual }) => (
        <Specimen key={name} title={name} note={note}>
          <TaskOneVisual visual={visual} className="max-w-reading" />
        </Specimen>
      ))}
    </Section>
  );
}
