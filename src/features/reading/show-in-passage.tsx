"use client";

import { Button } from "@/components/ui/button";

import { useWorkspace } from "./attempt-workspace";

/** Highlights words in the passage and takes the learner there. */
export function ShowInPassage({
  id,
  text,
  label,
  name,
}: {
  id: string;
  text: string;
  /** Said before the highlighted words: "Question 2". */
  label: string;
  /** What the words belong to, in the names of this button and the way back: "question 2". */
  name: string;
}) {
  const { showEvidence } = useWorkspace();
  return (
    <Button
      id={id}
      type="button"
      variant="outline"
      size="sm"
      onClick={() => showEvidence({ text, label, name, buttonId: id })}
    >
      Show in the passage
      <span className="sr-only">for {name}</span>
    </Button>
  );
}
