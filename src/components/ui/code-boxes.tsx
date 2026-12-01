"use client";

import { useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { codeDigits } from "@/lib/sign-in-code";

type Props = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type" | "maxLength" | "inputMode"> & {
  /** How many boxes: the longest code that can be typed. */
  length?: number;
  /** Controlled value (digits). Leave out to let the field keep its own. */
  value?: string;
  onValueChange?: (value: string) => void;
};

/**
 * A numeric code shown as a row of boxes, one digit each. It is one real
 * text field laid over the boxes, so pasting, the phone's "code from
 * Messages/Mail" suggestion, screen readers and the form's `name` all work as
 * for an ordinary field. Only digits are kept; spaces and dashes copied with
 * a code are dropped. A shorter code (the test site's demo code) leaves the
 * last boxes empty and can still be sent.
 */
export function CodeBoxes({ length = 6, value, onValueChange, className, onFocus, onBlur, ...props }: Props) {
  const [own, setOwn] = useState("");
  const [focused, setFocused] = useState(false);
  const digits = codeDigits(value ?? own, length);
  const invalid = props["aria-invalid"] === true || props["aria-invalid"] === "true";
  const active = Math.min(digits.length, length - 1);

  return (
    <div className={cn("relative inline-flex w-fit max-w-full gap-2", className)}>
      {Array.from({ length }, (_, index) => {
        const digit = digits[index];
        const current = focused && index === active;
        return (
          <span
            key={index}
            aria-hidden="true"
            className={cn(
              "flex h-12 w-11 shrink items-center justify-center rounded-md border bg-surface font-mono text-xl text-ink transition-colors duration-150",
              invalid ? "border-danger" : current ? "border-focus" : "border-control",
              current && "ring-2 ring-focus/30",
              props.disabled && "bg-sunken opacity-60",
            )}
          >
            {digit ?? (current ? <span className="h-6 w-px animate-pulse bg-ink motion-reduce:animate-none" /> : null)}
          </span>
        );
      })}
      <input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete={props.autoComplete ?? "one-time-code"}
        spellCheck={false}
        // Room for the spaces and dashes people paste with a code; only the digits are kept.
        maxLength={length * 2}
        value={digits}
        onChange={(event) => {
          const next = codeDigits(event.currentTarget.value, length);
          setOwn(next);
          onValueChange?.(next);
        }}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        // A tap anywhere on the boxes continues at the end of what is typed.
        onMouseUp={(event) => {
          const end = event.currentTarget.value.length;
          event.currentTarget.setSelectionRange(end, end);
        }}
        // 16px text keeps phones from zooming in; the digits are drawn by the boxes.
        className="absolute inset-0 h-full w-full cursor-text rounded-md border-0 bg-transparent p-0 text-base text-transparent caret-transparent outline-none selection:bg-transparent disabled:cursor-not-allowed"
      />
    </div>
  );
}
