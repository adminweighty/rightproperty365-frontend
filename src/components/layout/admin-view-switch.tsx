"use client";

import { useRouter } from "next/navigation";
import { setAdminView, useAdminView } from "@/components/layout/admin-view";
import { usePortal } from "@/components/layout/main-nav";
import { cn } from "@/lib/cn";

/**
 * For people with a portal (administrators and professionals): a switch
 * between the portal's menus and the site as a visitor sees it. Turning it
 * off opens the home page with the public menus; turning it on opens the
 * portal's dashboard. Renders nothing for visitors and customers.
 */
export function AdminViewSwitch({ className, labelClassName, onSwitched }: { className?: string; /** For the words beside the switch, e.g. to keep them for screen readers only on a crowded bar. */ labelClassName?: string; onSwitched?: () => void }) {
  const portal = usePortal();
  const view = useAdminView();
  const router = useRouter();
  if (!portal) return null;
  const on = view === "admin";

  return (
    <button
      type="button"
      role="switch"
      title={portal.switchLabel}
      aria-checked={on}
      onClick={() => {
        setAdminView(on ? "site" : "admin");
        router.push(on ? "/" : portal.home);
        onSwitched?.();
      }}
      className={cn(
        "group/switch inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-semibold text-ink hover:bg-sunken",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-150",
          on ? "border-primary bg-primary" : "border-control bg-sunken",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-[1.125rem] rounded-full bg-surface shadow-sm transition-[left] duration-150 motion-reduce:transition-none",
            on ? "left-[1.375rem]" : "left-0.5",
          )}
        />
      </span>
      <span className={labelClassName}>{portal.switchLabel}</span>
    </button>
  );
}
