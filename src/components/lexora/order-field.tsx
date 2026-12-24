"use client";

import { Check, RotateCcw } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Kbd } from "./kbd";

type OrderFieldProps = {
  /** The sentence before the words to order. */
  before: string;
  /** The words, shuffled; each is known by its place in this list. */
  words: string[];
  /** The sentence after them, with its end punctuation. */
  after: string;
  /** The words placed so far, in the order chosen. */
  placed: number[];
  onPlacedChange: (placed: number[]) => void;
  disabled?: boolean;
  /** Actions shown before Reset, such as Check. */
  children?: React.ReactNode;
};

const wordClass =
  "inline-flex min-h-control-md max-sm:min-h-control-lg cursor-pointer items-center gap-1.5 rounded-md border px-3 type-term-sm font-normal transition-[background-color,border-color,color] duration-120 ease-standard outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-default";

/**
 * Words to put in order (Phase 19). Each word is a toggle that keeps its place, so focus is never
 * lost: pressing it adds it after the last one placed, pressing it again takes it out. Pressing a
 * word in the sentence takes it out too, and moves focus to its toggle. A placed word has a tick
 * and a dashed outline, so colour isn't the only signal, and the sentence so far is announced.
 */
export function OrderField({
  before,
  words,
  after,
  placed,
  onPlacedChange,
  disabled = false,
  children,
}: OrderFieldProps) {
  const toggles = useRef<(HTMLButtonElement | null)[]>([]);
  // A key can take out the word in the sentence that has focus: its button goes, so its toggle
  // takes the focus instead of the page losing it.
  const lastFocused = useRef<number | null>(null);
  useLayoutEffect(() => {
    const word = lastFocused.current;
    if (word === null || placed.includes(word)) return;
    lastFocused.current = null;
    if (document.activeElement === document.body) toggles.current[word]?.focus();
  }, [placed]);
  const takeOut = (word: number) => onPlacedChange(placed.filter((i) => i !== word));
  const complete = placed.length === words.length;
  const chosen = placed.map((i) => words[i]!).join(" ");
  const sentence = [before, chosen, complete ? "" : "…", after].filter(Boolean).join(" ");

  return (
    <div data-slot="order-field" className="space-y-4">
      <div
        role="group"
        aria-label="Your sentence"
        className="flex min-h-control-lg flex-wrap items-center gap-2 rounded-md bg-muted px-4 py-4"
      >
        <span className="type-term-sm font-normal text-foreground">{before}</span>
        {placed.map((word) => (
          <button
            key={word}
            type="button"
            disabled={disabled}
            aria-label={`Take out ${words[word]!}`}
            onFocus={() => {
              lastFocused.current = word;
            }}
            onClick={() => {
              takeOut(word);
              toggles.current[word]?.focus();
            }}
            className={cn(
              wordClass,
              "border-border-strong bg-card text-foreground hover:border-input",
            )}
          >
            {words[word]}
          </button>
        ))}
        {complete ? null : (
          <span className="mx-0.5 inline-block w-16 border-b-2 border-input">
            <span className="sr-only">words missing</span>
          </span>
        )}
        <span className="type-term-sm font-normal text-foreground">{after}</span>
      </div>
      <p role="log" aria-live="polite" aria-label="Sentence so far" className="sr-only">
        {placed.length > 0 ? sentence : ""}
      </p>
      <div role="group" aria-label="Words to place" className="flex flex-wrap gap-2">
        {words.map((word, i) => {
          const used = placed.includes(i);
          return (
            <button
              key={i}
              ref={(element) => {
                toggles.current[i] = element;
              }}
              type="button"
              aria-pressed={used}
              disabled={disabled}
              onClick={() => (used ? takeOut(i) : onPlacedChange([...placed, i]))}
              className={cn(
                wordClass,
                used
                  ? "border-dashed border-border-strong bg-transparent text-muted-foreground"
                  : "border-border-strong bg-card text-foreground hover:border-input hover:bg-accent/40",
              )}
            >
              {used ? (
                <Check aria-hidden className="size-3.5 shrink-0" />
              ) : (
                <Kbd aria-hidden className="max-sm:hidden">
                  {i + 1}
                </Kbd>
              )}
              {word}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={disabled || placed.length === 0}
          onClick={() => {
            onPlacedChange([]);
            toggles.current[0]?.focus();
          }}
        >
          <RotateCcw data-icon="inline-start" />
          Reset
        </Button>
      </div>
    </div>
  );
}
