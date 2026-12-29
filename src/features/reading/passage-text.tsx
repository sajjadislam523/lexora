/** The passage as the learner reads it. */
export function PassageText({ paragraphs }: { paragraphs: readonly string[] }) {
  return (
    <section aria-labelledby="passage-title" className="space-y-4">
      <h2 id="passage-title" className="type-subheading text-foreground">
        Passage
      </h2>
      {paragraphs.map((paragraph, i) => (
        <p key={i} className="max-w-prose type-reading text-foreground">
          {paragraph}
        </p>
      ))}
    </section>
  );
}
