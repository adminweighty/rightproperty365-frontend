"use client";

import { useSyncExternalStore } from "react";

/**
 * Which items of the header's inline navigation did not fit on its one line
 * (their `href`s, in order). `MainNav` measures and reports them; the "More"
 * menu beside the bar lists exactly these on a desktop, so every page stays
 * reachable without the phone's menu button.
 */
const NONE: readonly string[] = [];
let overflow: readonly string[] = NONE;
const listeners = new Set<() => void>();

export function setNavOverflow(next: readonly string[]) {
  if (next.length === overflow.length && next.every((href, index) => href === overflow[index])) return;
  overflow = next.length === 0 ? NONE : next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNavOverflow(): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => overflow,
    () => NONE,
  );
}
