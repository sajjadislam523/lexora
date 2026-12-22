/**
 * How many words a piece of writing has: the one count for learners, in the editor and in the
 * stored `word_count`. Pure, so the browser and the server count the same.
 *
 * Words are separated by spaces, line breaks, em dashes, ellipses and double hyphens. A piece counts
 * when it has a letter or a digit, so a hyphenated word, a contraction, a date and "£2,500" are one
 * word each, and a bullet, a lone dash or an emoji is none. Where a case is unclear, the rule tends
 * to count fewer words, so nobody is told too early that they have reached a prompt's minimum.
 *
 * The rule is Lexora's own: we found none published by IELTS for counting words in Writing.
 * Changing it means recounting the stored `writing_attempts.word_count`. The draft analysis splits
 * text with the same two patterns (`analysis/tokens.ts`), so both agree on what a word is.
 */
export const BREAK = /\s+|[—…]|-{2,}|\.{3,}/u;
export const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

export function countWords(text: string) {
  return text.split(BREAK).filter((piece) => LETTER_OR_DIGIT.test(piece)).length;
}
