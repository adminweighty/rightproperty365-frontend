/**
 * The logic of `SearchableMultiSelect`
 * (src/components/ui/searchable-multi-select.tsx) as pure functions: what a
 * tick does, when the limit is reached, and what is wrong with a selection.
 * Matching what was typed is `filterOptions` of `searchable-select.ts`, so one
 * field and many fields are searched the same way.
 *
 * This file must stay free of imports and of TypeScript-only syntax that is
 * not erasable: Node runs it directly for the tests
 * (scripts/multi-select.test.mjs).
 */

export type SelectionLimits = { min?: number; max?: number };

/** The selection without repeats or empty values, in the order chosen. */
export function cleanSelection(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (value === "" || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

/** True when another value may still be ticked. */
export function canAdd(selected: readonly string[], max?: number): boolean {
  return max === undefined || cleanSelection(selected).length < max;
}

/**
 * Ticking or unticking one value. Unticking always works; ticking does
 * nothing once the limit is reached, so the caller can keep the box disabled.
 */
export function toggleValue(selected: readonly string[], value: string, max?: number): string[] {
  const clean = cleanSelection(selected);
  if (clean.includes(value)) return clean.filter((item) => item !== value);
  if (value === "" || !canAdd(clean, max)) return clean;
  return [...clean, value];
}

/**
 * What is wrong with a selection, in words for the person choosing; null when
 * it can be sent. `known` are the values that may be chosen: one that is not
 * among them (a service that has since been withdrawn) must be unticked first.
 */
export function selectionProblem(
  selected: readonly string[],
  known: readonly string[],
  { min = 0, max }: SelectionLimits = {},
  noun = "option",
): string | null {
  const clean = cleanSelection(selected);
  const plural = (count: number) => `${count} ${noun}${count === 1 ? "" : "s"}`;
  if (clean.length < min) return min === 1 ? `Choose at least one ${noun}.` : `Choose at least ${plural(min)}.`;
  if (max !== undefined && clean.length > max) return `Choose at most ${plural(max)}. You have chosen ${clean.length}.`;
  const unknown = clean.filter((value) => !known.includes(value));
  if (unknown.length > 0) {
    return unknown.length === 1
      ? `One ${noun} you chose is no longer offered. Remove it and save again.`
      : `${unknown.length} ${noun}s you chose are no longer offered. Remove them and save again.`;
  }
  return null;
}

/** "3 of 20 chosen", or "3 chosen" with no limit. */
export function selectionCount(selected: readonly string[], max?: number): string {
  const count = cleanSelection(selected).length;
  return max === undefined ? `${count} chosen` : `${count} of ${max} chosen`;
}
