"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useId } from "react";

import {
  chooseTheme,
  THEME_CHOICES,
  type ThemeChoice as Choice,
  useThemeChoice,
} from "@/lib/theme";

const LABELS: Record<Choice, { label: string; icon: typeof Sun }> = {
  device: { label: "Match device", icon: Monitor },
  light: { label: "Light", icon: Sun },
  dark: { label: "Dark", icon: Moon },
};

/**
 * Match device, light or dark (docs/DESIGN.md §9.5): one radio group on a segmented track. A choice
 * applies at once and is kept in this browser, so there is nothing to save. The chosen one is
 * outlined and shows a tick in place of its icon, so colour isn't the only signal.
 */
export function ThemeChoice() {
  const name = useId();
  const choice = useThemeChoice();

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Theme</legend>
      <div role="presentation" className="inline-flex max-w-full rounded-md bg-muted p-0.5">
        {THEME_CHOICES.map((value) => {
          const { label, icon } = LABELS[value];
          const Icon = choice === value ? Check : icon;
          return (
            <label
              key={value}
              className="flex h-control-md cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-transparent px-3 type-label whitespace-nowrap text-muted-foreground transition-[color,background-color,border-color,box-shadow] duration-120 ease-standard hover:text-foreground has-checked:border-input has-checked:bg-card has-checked:text-foreground has-checked:shadow-xs has-focus-visible:ring-2 has-focus-visible:ring-ring max-sm:h-11 max-sm:gap-1 max-sm:px-2"
            >
              <input
                type="radio"
                name={name}
                value={value}
                checked={choice === value}
                onChange={() => chooseTheme(value)}
                className="sr-only"
              />
              <Icon aria-hidden className="size-4 shrink-0" />
              {label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
