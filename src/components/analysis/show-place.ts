import type { Occurrence } from "@/writing/analysis/linkers";

/** The element ID of a finished answer's text. The editor's field is `answer`. */
export const FINISHED_ANSWER_ID = "finished-answer";

/** Text with line breaks as a text field gives them, so that places found in it fit the field. */
export const fieldText = (text: string) => text.replace(/\r\n?/g, "\n");

/** Whether the places found in one text no longer fit the answer. Null: the answer isn't known yet. */
export const isOutOfDate = (checked: string, current: string | null) =>
  current !== null && current !== checked;

/**
 * Selects a place in the editor's field and brings it into view (P10.5b). Only selects: the text is
 * never touched, so nothing is saved. False, with nothing selected, when the field no longer has
 * those words there.
 */
export function selectInField(
  field: Pick<HTMLTextAreaElement, "value" | "setSelectionRange" | "focus"> | null,
  { start, end, text }: Occurrence,
) {
  if (!field || field.value.slice(start, end) !== text) return false;
  field.focus();
  field.setSelectionRange(start, end);
  return true;
}

/**
 * What decides where a field's lines break and how high they are. Each by its own name: the `font`
 * shorthand reads as empty when it can't hold every setting.
 */
const TEXT_LAYOUT = [
  "padding",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-feature-settings",
  "font-variation-settings",
  "font-optical-sizing",
  "letter-spacing",
  "word-spacing",
  "line-height",
  "tab-size",
  "overflow-wrap",
  "word-break",
];

/**
 * Scrolls a field so that a place is about a third of the way down, and the page if needed. Browsers don't scroll a field to
 * a selection made from code, and none says where in it a character is, so the text before the place
 * is measured in a copy that is gone again at once.
 */
export function scrollFieldTo(field: HTMLTextAreaElement, start: number) {
  const layout = getComputedStyle(field);
  const copy = document.createElement("div");
  for (const name of TEXT_LAYOUT) copy.style.setProperty(name, layout.getPropertyValue(name));
  copy.style.setProperty("box-sizing", "border-box");
  copy.style.setProperty("width", `${field.clientWidth}px`);
  copy.style.setProperty("white-space", "pre-wrap");
  copy.style.setProperty("position", "absolute");
  copy.style.setProperty("visibility", "hidden");
  const place = document.createElement("span");
  // The rest of the word too, so that it wraps as it does in the field.
  place.textContent = field.value.slice(start, start + 50);
  copy.append(field.value.slice(0, start), place);
  document.body.append(copy);
  const top = place.offsetTop;
  copy.remove();
  field.scrollTop = top - field.clientHeight / 3;
  // On a phone the field itself can be mostly out of the window.
  const line = field.getBoundingClientRect().top + top - field.scrollTop;
  bringIntoView(line, line);
}

/** Scrolls the page to put a place in the middle, unless it is comfortably in view already. */
function bringIntoView(top: number, bottom: number) {
  if (top >= window.innerHeight / 5 && bottom <= window.innerHeight * 0.8) return;
  window.scrollBy({ top: (top + bottom - window.innerHeight) / 2 });
}

/** The same in a finished answer, which is a paragraph holding one piece of text. */
export function selectInParagraph(paragraph: HTMLElement | null, { start, end, text }: Occurrence) {
  const node = paragraph?.firstChild;
  if (!paragraph || !node || node.nodeValue?.slice(start, end) !== text) return false;
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  paragraph.focus({ preventScroll: true });
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  const { top, bottom } = range.getBoundingClientRect();
  bringIntoView(top, bottom);
  return true;
}
