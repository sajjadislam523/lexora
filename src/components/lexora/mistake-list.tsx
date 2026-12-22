import { evidenceText } from "@/learning/status";

import { MistakeRow } from "./mistake-row";

/** The learner's recurring mistakes, as Home and Progress list them, each opening its language page. */
export function MistakeList({
  mistakes,
}: {
  mistakes: (Parameters<typeof evidenceText>[0] & {
    wrong: string;
    right: string;
    why: string | null;
    term: string;
    href: string;
  })[];
}) {
  return (
    <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-card">
      {mistakes.map((mistake) => (
        <li key={`${mistake.term}:${mistake.kind}:${mistake.wrong}`}>
          <MistakeRow
            wrong={mistake.wrong}
            right={mistake.right}
            why={[mistake.why, evidenceText(mistake)].filter(Boolean).join(" ")}
            action={{ label: `Open “${mistake.term}”`, href: mistake.href }}
          />
        </li>
      ))}
    </ul>
  );
}
