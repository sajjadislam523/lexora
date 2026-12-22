"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useSavedSense, type SaveTarget } from "./saved-language";

/** The save toggle for one sense in a compact list: the same flow as the language page's button. */
export function SaveIconButton({ target }: { target: SaveTarget }) {
  const { saved, loading, pending, toggle } = useSavedSense(target);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-pressed={saved}
      aria-busy={loading || pending}
      aria-label={
        saved
          ? `Saved — remove “${target.label}” from your language bank`
          : `Save “${target.label}” to your language bank`
      }
      onClick={toggle}
      className={cn("shrink-0 max-sm:size-11", saved && "text-ink hover:text-ink")}
    >
      {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
    </Button>
  );
}
