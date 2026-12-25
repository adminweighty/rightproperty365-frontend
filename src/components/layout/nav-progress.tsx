"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NavLocationWatcher } from "@/components/layout/nav-location";
import { startsPageNavigation } from "@/lib/nav-progress";

/** A page that arrives sooner than this shows no bar at all. */
const SHOW_AFTER_MS = 120;
/** A navigation that never finishes (it was cancelled, or failed) stops showing as loading. */
const GIVE_UP_AFTER_MS = 20_000;

/**
 * A thin bar at the top of the page from the moment a link to another page is
 * clicked until that page is shown. A page that needs the server takes a
 * moment on a slow connection, and without this nothing on screen says the
 * click was taken.
 *
 * It listens for clicks on links (the app's own navigations give the browser
 * nothing to show) and ends when the address changes.
 */
export function NavProgress() {
  const [loading, setLoading] = useState(false);
  const timers = useRef<{ show?: number; giveUp?: number }>({});

  const stop = useCallback(() => {
    window.clearTimeout(timers.current.show);
    window.clearTimeout(timers.current.giveUp);
    setLoading(false);
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const starts = startsPageNavigation(
        {
          href: anchor.href,
          target: anchor.target,
          download: anchor.hasAttribute("download"),
          button: event.button,
          modified: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
        },
        window.location.href,
      );
      if (!starts) return;
      window.clearTimeout(timers.current.show);
      window.clearTimeout(timers.current.giveUp);
      timers.current.show = window.setTimeout(() => setLoading(true), SHOW_AFTER_MS);
      timers.current.giveUp = window.setTimeout(stop, GIVE_UP_AFTER_MS);
    }
    // Capture: the app's links cancel the click before it bubbles to the document.
    document.addEventListener("click", onClick, true);
    // Coming back with the browser's Back button restores the page as it was left.
    window.addEventListener("pageshow", stop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pageshow", stop);
      stop();
    };
  }, [stop]);

  return (
    <>
      {/* The new page is on screen once the address has changed. */}
      <NavLocationWatcher onChange={stop} />
      {loading && (
        <>
          <div aria-hidden="true" className="nav-progress" />
          <p role="status" className="sr-only">
            Loading the page
          </p>
        </>
      )}
    </>
  );
}
