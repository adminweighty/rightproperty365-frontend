"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Rendered once, in the root layout. It draws nothing.
 *
 * Opens every new page at its top. Next.js keeps the scroll position on a
 * client-side navigation while the new page is still in view, so a link low
 * on a long page (the home page's "View all", for example) landed partway
 * down the next one.
 *
 * Only a change of page (the path) scrolls. Left as they are:
 *   - the same page with other filters or another results page (the query),
 *     where links that keep the place say so with `scroll={false}`;
 *   - Back and Forward, where the browser puts the place back;
 *   - a link to an anchor (`#id`), which scrolls to it.
 */
export function ScrollToTop() {
  const pathname = usePathname();
  const first = useRef(true);
  const historyMove = useRef(false);

  useEffect(() => {
    const mark = () => {
      historyMove.current = true;
    };
    window.addEventListener("popstate", mark);
    return () => window.removeEventListener("popstate", mark);
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (historyMove.current) {
      historyMove.current = false;
      return;
    }
    if (window.location.hash) return;
    // "instant": the page's smooth scrolling is for in-page links, not for arriving.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
