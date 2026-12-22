/**
 * A page's HTML as the browser shows it once streaming has finished (P9.10b).
 *
 * React sends a Suspense boundary in one of two shapes, and timing decides which:
 * - ready before the first chunk goes out: in place, `<!--$-->content<!--/$-->`;
 * - not ready: `<!--$?--><template id="B:n"></template>fallback<!--/$-->` where it belongs, and the
 *   content later, after the shell and outside `<main>`, as `<div hidden id="S:n">content</div>`
 *   with a script that moves it (`$RC("B:n","S:n")`). `n` is hexadecimal.
 *
 * A segment can also stand in for part of another one, as `<template id="P:n"></template>` filled by
 * `$RS("S:n","P:n")`: a page under a loading file arrives that way.
 *
 * `shown` moves each streamed segment into its boundary, as that script does, so the checks that
 * read rows from `<main>` pass in both shapes. It needs the response's comments, so run it before
 * stripping them. A fallback with no segment stays; a page with nothing streamed is unchanged.
 */
export function shown(html: string): string {
  const segments = new Map<string, string>();
  let out = html;
  for (let hidden = SEGMENT.exec(out); hidden; hidden = SEGMENT.exec(out)) {
    const open = hidden.index + hidden[0].length;
    const close = closingDiv(out, open);
    if (close === null) break;
    segments.set(hidden[1]!, out.slice(open, close.start));
    out = out.slice(0, hidden.index) + out.slice(close.end);
  }
  // A segment can hold another one's place, so repeat until nothing moves.
  for (let moved = true; moved;) {
    moved = false;
    for (const [id, content] of segments) {
      const placeholder = `<template id="P:${id}"></template>`;
      const start = out.indexOf(`<!--$?--><template id="B:${id}"></template>`);
      const end = start < 0 ? null : boundaryEnd(out, start);
      if (end !== null) {
        out = `${out.slice(0, start)}<!--$-->${content}<!--/$-->${out.slice(end)}`;
      } else if (out.includes(placeholder)) {
        out = out.replace(placeholder, () => content);
      } else continue;
      segments.delete(id);
      moved = true;
    }
  }
  return out;
}

/** The page's `<main>`, as shown. */
export function main(html: string): string {
  return shown(html).match(/<main[\s\S]*?<\/main>/)![0];
}

const SEGMENT = /<div hidden id="S:([0-9a-f]+)">/;

/** Where the `<div>` opened just before `from` closes, counting the divs inside it. */
function closingDiv(html: string, from: number) {
  const tags = /<\/?div\b[^>]*>/g;
  tags.lastIndex = from;
  let depth = 1;
  for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
    depth += tag[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return { start: tag.index, end: tag.index + tag[0].length };
  }
  return null;
}

/** The end of the boundary that opens at `from`, counting the boundaries inside it. */
function boundaryEnd(html: string, from: number) {
  const marks = /<!--(\$[?!]?|\/\$)-->/g;
  marks.lastIndex = from;
  let depth = 0;
  for (let mark = marks.exec(html); mark; mark = marks.exec(html)) {
    depth += mark[1] === "/$" ? -1 : 1;
    if (depth === 0) return mark.index + mark[0].length;
  }
  return null;
}
