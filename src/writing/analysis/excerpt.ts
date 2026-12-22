import type { TextSpan } from "./tokens";

/** How much of the text to show on each side of a word, at most. */
const AROUND = 40;

/** A line of the text around a place, cut at spaces, and where the place is in it. */
export function excerptAt(text: string, { start, end }: TextSpan): { text: string } & TextSpan {
  const lineStart = Math.max(...["\n", "\r"].map((mark) => text.lastIndexOf(mark, start - 1))) + 1;
  const ends = ["\n", "\r"].map((mark) => text.indexOf(mark, end)).filter((at) => at >= 0);
  const lineEnd = Math.min(text.length, ...ends);

  let from = lineStart;
  if (start - lineStart > AROUND) {
    const space = text.slice(start - AROUND, start).search(/\s/);
    from = space < 0 ? start : start - AROUND + space + 1;
  }
  let to = lineEnd;
  if (lineEnd - end > AROUND) {
    const kept = /^.*(?=\s)/su.exec(text.slice(end, end + AROUND))?.[0];
    to = end + (kept?.length ?? 0);
  }
  const before = from > lineStart ? "… " : "";
  const after = to < lineEnd ? " …" : "";
  const offset = before.length - from;
  return {
    text: before + text.slice(from, to) + after,
    start: start + offset,
    end: end + offset,
  };
}
