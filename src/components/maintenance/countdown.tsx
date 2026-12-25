"use client";

import { useSyncExternalStore } from "react";
import { countdownParts } from "@/lib/site-maintenance";

// The current second, read in the browser only: the server does not know the
// visitor's clock, so the first paint shows dashes instead of a wrong time.
function subscribe(onTick: () => void) {
  const timer = window.setInterval(onTick, 1000);
  return () => window.clearInterval(timer);
}
const currentSecond = () => Math.floor(Date.now() / 1000);
const noClock = () => null;

const two = (value: number) => String(value).padStart(2, "0");

/** Days, hours, minutes and seconds left until `endsAt` (milliseconds), counting down each second. */
export function Countdown({ endsAt }: { endsAt: number }) {
  const second = useSyncExternalStore(subscribe, currentSecond, noClock);
  const parts = second === null ? null : countdownParts(endsAt, second * 1000);

  if (parts?.done) {
    return (
      <p role="status" className="mt-8 text-lg font-semibold text-ink">
        Almost there. We are finishing up and will be back shortly.
      </p>
    );
  }

  const tiles = [
    { label: "Days", value: parts ? String(parts.days) : "--" },
    { label: "Hours", value: parts ? two(parts.hours) : "--" },
    { label: "Minutes", value: parts ? two(parts.minutes) : "--" },
    { label: "Seconds", value: parts ? two(parts.seconds) : "--" },
  ];

  return (
    // A timer, not a live region: announcing every second would drown a screen reader.
    <dl role="timer" aria-label="Time until the site is back" className="mt-8 grid grid-cols-4 gap-2 sm:gap-4">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="flex flex-col-reverse rounded-lg border border-line bg-surface px-1 py-4 shadow-xs sm:px-4 sm:py-6"
        >
          <dt className="mt-1 text-xs font-medium uppercase tracking-wide text-muted sm:text-sm">{tile.label}</dt>
          <dd className="font-mono text-3xl font-semibold tabular-nums text-brand sm:text-5xl">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}
