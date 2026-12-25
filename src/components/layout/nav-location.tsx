"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

export type NavLocation = { pathname: string; search: string };

function Watcher({ onChange }: { onChange: (location: NavLocation) => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    onChange({ pathname, search });
  }, [pathname, search, onChange]);
  return null;
}

/**
 * Tells a menu which page is being shown, and again after every navigation,
 * so it can mark the current item. It draws nothing.
 *
 * The address is only known at request time, so it is read inside its own
 * Suspense boundary: the menu itself is still prerendered, and the current
 * item is marked once the page is interactive. Pass a stable `onChange` (a
 * state setter).
 */
export function NavLocationWatcher({ onChange }: { onChange: (location: NavLocation) => void }) {
  return (
    <Suspense fallback={null}>
      <Watcher onChange={onChange} />
    </Suspense>
  );
}
