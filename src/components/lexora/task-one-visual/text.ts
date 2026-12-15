/** Numbers as a Task 1 visual prints them, and how wide its text is. Pure. */

// One fixed locale, so the server and the browser print the same text; authored decimals stay.
const numberFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 6 });
export const formatNumber = (value: number) => numberFormat.format(value);

/** The width of one `type-micro` character, in rem: for text that must not touch its neighbour. */
export const MICRO_CHAR_REM = 0.47;

/** The longest word in some labels, in characters: the part that can't wrap. */
export const longestWord = (labels: string[]) =>
  Math.max(...labels.flatMap((label) => label.split(/\s+/)).map((word) => word.length));
