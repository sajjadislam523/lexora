"use client";

import { RotateCcw } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type CorrectionFieldProps = Omit<
  React.ComponentProps<typeof Textarea>,
  "value" | "defaultValue" | "onChange" | "onKeyDown" | "ref"
> & {
  /** The sentence as it starts, and as Reset restores it. */
  original: string;
  value: string;
  onValueChange: (value: string) => void;
  fieldRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** Actions shown before Reset, such as the form's submit button. */
  children?: React.ReactNode;
};

/**
 * A sentence to correct in place: prefilled, wrapping at any width, with Reset to start again.
 * It holds one sentence, so Enter submits its form instead of adding a line, and pasted line
 * breaks become spaces.
 */
export function CorrectionField({
  original,
  value,
  onValueChange,
  fieldRef,
  readOnly,
  className,
  children,
  ...props
}: CorrectionFieldProps) {
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const ref = fieldRef ?? ownRef;

  return (
    <div data-slot="correction-field" className="space-y-3">
      <Textarea
        ref={ref}
        rows={2}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={value}
        readOnly={readOnly}
        onChange={(event) => onValueChange(event.target.value.replace(/\s*[\r\n]+\s*/g, " "))}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (!readOnly) event.currentTarget.form?.requestSubmit();
        }}
        className={cn("resize-none", className)}
        {...props}
      />
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={readOnly || value === original}
          onClick={() => {
            onValueChange(original);
            ref.current?.focus();
          }}
        >
          <RotateCcw data-icon="inline-start" />
          Reset
        </Button>
      </div>
    </div>
  );
}
