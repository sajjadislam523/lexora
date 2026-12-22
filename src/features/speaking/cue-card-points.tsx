/** What a Part 2 card asks the learner to cover (SPEC S1). */
export function CueCardPoints({ points }: { points: string[] }) {
  return (
    <div className="space-y-1.5">
      <p className="type-label text-foreground">Talk about:</p>
      <ul className="list-disc space-y-1 pl-5 type-body text-foreground marker:text-subtle-foreground">
        {points.map((point) => (
          <li key={point} className="wrap-break-word">
            {point}
          </li>
        ))}
      </ul>
    </div>
  );
}
