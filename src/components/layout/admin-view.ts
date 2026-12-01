"use client";

import { useSyncExternalStore } from "react";

/**
 * Which navigation a signed-in administrator sees: the administrator portal
 * (the default) or the site as a visitor sees it. A choice of menus only: the
 * session and what the administrator may do are the same in both. Remembered
 * in this browser.
 */
export type AdminView = "admin" | "site";

const KEY = "rp365.admin-view";
const listeners = new Set<() => void>();
let current: AdminView | null = null;

function read(): AdminView {
  if (current) return current;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(KEY);
  } catch {
    // Private windows and blocked storage: the portal view, not remembered.
  }
  current = stored === "site" ? "site" : "admin";
  return current;
}

export function setAdminView(view: AdminView) {
  current = view;
  try {
    window.localStorage.setItem(KEY, view);
  } catch {
    // Not remembered; it still applies until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The view in this browser. The server, and the first paint, use the portal view. */
export function useAdminView(): AdminView {
  return useSyncExternalStore(subscribe, read, () => "admin");
}
