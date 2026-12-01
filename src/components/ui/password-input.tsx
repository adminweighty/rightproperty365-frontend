"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";

/**
 * A password field with an eye button that shows what was typed and hides it
 * again. Used for every password on the site: sign-in, registration, reset,
 * and the account pages. The field stays a password field for the browser's
 * password manager (`autoComplete` is the caller's); only how it is drawn
 * changes.
 */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative w-full">
      <Input
        {...props}
        type={shown ? "text" : "password"}
        // Shown as text, it must still not be corrected, capitalised or remembered as a word.
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        className={cn("pr-12", className)}
      />
      <button
        type="button"
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        aria-controls={props.id}
        disabled={props.disabled}
        onClick={() => setShown((value) => !value)}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
