"use client";

import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { controlClass } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { canAdd, cleanSelection, selectionCount, toggleValue } from "@/lib/multi-select";
import { filterOptions, flattenOptions, type SelectItem } from "@/lib/searchable-select";

type Props = {
  /** The id the field's `<label htmlFor>` points at: it names the search box. Ids of the list and its boxes derive from it. */
  id: string;
  /** The form field name. Every ticked box is submitted under it, as with native checkboxes. */
  name?: string;
  /** Options and groups of options, in order, as `SearchableSelect` takes them. */
  options: SelectItem[];
  value: string[];
  onValueChange: (value: string[]) => void;
  /** The most that may be chosen. At the limit the unticked boxes are disabled. */
  max?: number;
  /** What one option is called: "service". Used in the count and the empty state. */
  noun?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/**
 * Choosing several options from a long, grouped list: the companion of
 * `SearchableSelect`, searched the same way (`filterOptions`).
 *
 * A search box over native checkboxes under their group headings, with what
 * is chosen repeated above as removable chips. The boxes are real form
 * controls, so the keyboard, a screen reader and a form submitted without
 * JavaScript all work as with any checkbox list; typing only hides the rows
 * that do not match, it never unticks one.
 *
 * Logic: src/lib/multi-select.ts (checked by `npm test`).
 */
export function SearchableMultiSelect({
  id,
  name,
  options,
  value,
  onValueChange,
  max,
  noun = "option",
  placeholder,
  disabled,
  className,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: Props) {
  const [query, setQuery] = useState("");
  const flat = useMemo(() => flattenOptions(options), [options]);
  const selected = useMemo(() => cleanSelection(value), [value]);
  const matches = useMemo(() => new Set(filterOptions(flat, query.trim() || null).map((option) => option.value)), [flat, query]);
  const room = canAdd(selected, max);
  const listId = `${id}-list`;
  const statusId = `${id}-status`;

  // The groups in their order, each with its options; options outside a group come first under no heading.
  const groups = useMemo(() => {
    const out: { key: string; label?: string; options: typeof flat }[] = [];
    for (const option of flat) {
      const key = String(option.groupIndex);
      let group = out.find((item) => item.key === key);
      if (!group) {
        group = { key, label: option.group, options: [] };
        out.push(group);
      }
      group.options.push(option);
    }
    return out;
  }, [flat]);

  const labelOf = (code: string) => flat.find((option) => option.value === code)?.label;
  const toggle = (code: string) => onValueChange(toggleValue(selected, code, max));
  const shown = matches.size;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {selected.length > 0 && (
        <ul aria-label={`Chosen ${noun}s`} className="flex flex-wrap gap-2">
          {selected.map((code) => {
            const label = labelOf(code);
            return (
              <li key={code}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(code)}
                  className={cn(
                    "flex min-h-9 items-center gap-1.5 rounded-full border pl-3 pr-2 text-sm font-medium transition-colors",
                    label
                      ? "border-line-strong bg-primary-soft text-primary-ink hover:border-primary"
                      : "border-danger bg-danger-soft text-ink hover:border-ink",
                  )}
                >
                  <span className="sr-only">Remove </span>
                  {label ?? "No longer offered"}
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id={id}
          type="search"
          role="searchbox"
          aria-controls={listId}
          aria-describedby={[describedBy, statusId].filter(Boolean).join(" ")}
          aria-invalid={invalid}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          disabled={disabled}
          placeholder={placeholder ?? `Search ${noun}s`}
          value={query}
          className={cn(controlClass, "h-11 pl-9")}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Enter in the search box must not submit the form around it.
            if (event.key === "Enter") event.preventDefault();
            if (event.key === "Escape" && query) {
              event.preventDefault();
              setQuery("");
            }
          }}
        />
      </div>

      <div
        id={listId}
        role="group"
        aria-label={`${noun.charAt(0).toUpperCase()}${noun.slice(1)}s to choose from`}
        className={cn(
          "max-h-80 overflow-y-auto overscroll-contain rounded-md border bg-surface py-1",
          invalid ? "border-danger" : "border-control",
        )}
      >
        {groups.map((group) => {
          const visible = group.options.filter((option) => matches.has(option.value));
          const headingId = `${id}-group-${group.key}`;
          return (
            <div key={group.key} role={group.label ? "group" : undefined} aria-labelledby={group.label ? headingId : undefined} hidden={visible.length === 0}>
              {group.label && (
                <div id={headingId} className="px-3 pb-1 pt-3 text-sm font-semibold text-muted">
                  {group.label}
                </div>
              )}
              {group.options.map((option) => {
                const checked = selected.includes(option.value);
                const blocked = disabled || option.disabled || (!checked && !room);
                return (
                  <label
                    key={option.value}
                    hidden={!matches.has(option.value)}
                    className={cn(
                      "flex min-h-11 items-center gap-3 py-2 pr-3 text-base leading-snug",
                      group.label ? "pl-5" : "pl-3",
                      blocked ? "cursor-not-allowed text-subtle" : "cursor-pointer text-ink hover:bg-soft",
                      checked && "font-semibold",
                      // `hidden` and `flex` both set display: the attribute must win.
                      "[&[hidden]]:hidden",
                    )}
                  >
                    <input
                      type="checkbox"
                      name={name}
                      value={option.value}
                      checked={checked}
                      disabled={blocked}
                      onChange={() => toggle(option.value)}
                      className="size-5 shrink-0 accent-primary"
                    />
                    <span className="min-w-0 flex-1 wrap-break-word">
                      {option.label}
                      {option.secondary && <span className="font-normal text-muted"> {option.secondary}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          );
        })}
        {shown === 0 && (
          <p className="flex min-h-11 items-center px-3 text-base text-muted">
            {flat.length === 0 ? `There are no ${noun}s to choose from yet.` : `No ${noun} matches “${query.trim()}”.`}
          </p>
        )}
      </div>

      <p id={statusId} role="status" className="text-sm text-muted">
        {selectionCount(selected, max)}
        {!room && ` · that is the most you can choose`}
        {query.trim() && shown > 0 && ` · ${shown} ${shown === 1 ? "match" : "matches"}`}
      </p>
    </div>
  );
}
