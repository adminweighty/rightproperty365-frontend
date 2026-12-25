"use client";

import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cardLift, ListingCard, type PeriodLabels } from "@/components/listings/listing-card";
import { useReveal } from "@/components/motion/gsap";
import type { Placement } from "@/lib/analytics/core";
import type { Listing } from "@/lib/api/types";

type Props = {
  /** Names the scrolling region for assistive technology, e.g. "Just listed". */
  label: string;
  listings: Listing[];
  /** Ids to mark with a "New" badge. */
  newIds?: string[];
  /** The labels of the API’s `price_periods` set, for the cards. */
  periods?: PeriodLabels;
  /** Where the impressions of these cards are counted (src/lib/analytics). */
  placement?: Placement;
  className?: string;
};

/** How long a card stays before the row moves on by one. */
const AUTO_SCROLL_MS = 4500;

const control =
  "size-11 items-center justify-center rounded-full border border-line-strong bg-surface text-ink shadow-xs transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary-ink";

/**
 * A horizontally scrolling row of listing cards. It is a native scroll
 * container with scroll snapping, so touch, trackpad and keyboard scrolling
 * work without JavaScript; its scrollbar is not drawn.
 *
 * The row moves on by one card every few seconds and starts again at the
 * end. It waits while the pointer is over it, while something in it has
 * focus, while it is off screen or the tab is hidden, and it never moves for
 * someone who asked for reduced motion. The pause button stops it for good.
 *
 * "See all" opens every card of the row in a dialog, as a grid, for people
 * who would rather look at them all at once.
 */
export function ListingRail({ label, listings, newIds = [], periods, placement = "rail", className }: Props) {
  const track = useRef<HTMLUListElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = useId();
  const [playing, setPlaying] = useState(true);
  const [open, setOpen] = useState(false);
  // Decided in the browser: whether the row may move by itself at all.
  const [canAutoScroll, setCanAutoScroll] = useState(false);
  // The cards slide in from the right, the way the row scrolls. The row clips them, so the page never widens.
  useReveal(track, { targets: "children", from: "right" });

  function scroll(direction: 1 | -1) {
    const element = track.current;
    if (!element) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollBy({
      left: direction * element.clientWidth * 0.85,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decide = () => setCanAutoScroll(!reduceMotion.matches && element.scrollWidth > element.clientWidth + 4);
    decide();
    reduceMotion.addEventListener("change", decide);
    window.addEventListener("resize", decide);
    return () => {
      reduceMotion.removeEventListener("change", decide);
      window.removeEventListener("resize", decide);
    };
  }, [listings.length]);

  useEffect(() => {
    const element = track.current;
    if (!element || !canAutoScroll || !playing || open) return;
    let held = false;
    let visible = false;
    const hold = () => {
      held = true;
    };
    const release = () => {
      held = false;
    };
    const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.4 });
    observer.observe(element);
    const container = element.parentElement ?? element;
    container.addEventListener("pointerenter", hold);
    container.addEventListener("pointerleave", release);
    container.addEventListener("focusin", hold);
    container.addEventListener("focusout", release);
    // A finger on the row: wait, and carry on a while after it lifts.
    let touchTimer = 0;
    const touchStart = () => {
      window.clearTimeout(touchTimer);
      hold();
    };
    const touchEnd = () => {
      touchTimer = window.setTimeout(release, AUTO_SCROLL_MS);
    };
    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchend", touchEnd, { passive: true });

    const timer = window.setInterval(() => {
      if (held || !visible || document.hidden) return;
      const first = element.firstElementChild as HTMLElement | null;
      if (!first) return;
      const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 0;
      const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 4;
      if (atEnd) element.scrollTo({ left: 0, behavior: "smooth" });
      else element.scrollBy({ left: first.offsetWidth + gap, behavior: "smooth" });
    }, AUTO_SCROLL_MS);

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(touchTimer);
      observer.disconnect();
      container.removeEventListener("pointerenter", hold);
      container.removeEventListener("pointerleave", release);
      container.removeEventListener("focusin", hold);
      container.removeEventListener("focusout", release);
      element.removeEventListener("touchstart", touchStart);
      element.removeEventListener("touchend", touchEnd);
    };
  }, [canAutoScroll, playing, open]);

  function showAll() {
    setOpen(true);
    // The dialog's content is drawn on this render; open it on the next frame.
    requestAnimationFrame(() => dialog.current?.showModal());
  }

  return (
    <div className={className}>
      <ul
        ref={track}
        tabIndex={0}
        role="region"
        aria-label={`${label}, scrollable`}
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-3 pt-2 [scrollbar-width:none] md:-mx-8 md:scroll-px-8 md:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {listings.map((listing, index) => (
          <li key={listing.id} className={`flex w-[15rem] shrink-0 snap-start [&>article]:w-full sm:w-[17.5rem] ${cardLift}`}>
            <ListingCard
              listing={listing}
              isNew={newIds.includes(listing.id)}
              periods={periods}
              impression={{ placement, rank: index + 1 }}
            />
          </li>
        ))}
      </ul>

      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        {listings.length > 1 && (
          <button
            type="button"
            onClick={showAll}
            className="mr-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink shadow-xs transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary-ink"
          >
            <LayoutGrid className="size-4" aria-hidden="true" />
            See all {listings.length}
            <span className="sr-only"> in {label}</span>
          </button>
        )}
        {canAutoScroll && (
          <button
            type="button"
            className={`flex ${control}`}
            aria-pressed={!playing}
            aria-label={playing ? `Pause ${label} moving by itself` : `Let ${label} move by itself`}
            onClick={() => setPlaying((value) => !value)}
          >
            {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
          </button>
        )}
        <button type="button" className={`hidden md:flex ${control}`} aria-label={`Scroll ${label} back`} onClick={() => scroll(-1)}>
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <button type="button" className={`hidden md:flex ${control}`} aria-label={`Scroll ${label} forward`} onClick={() => scroll(1)}>
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* A native dialog: the browser keeps focus inside it, closes it on Escape and returns focus to "See all". */}
      <dialog
        ref={dialog}
        aria-labelledby={dialogTitle}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          // A click on the dimmed page around the panel closes it.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto max-h-[92dvh] w-[min(72rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-xl border border-line bg-surface p-0 text-ink shadow-lg backdrop:bg-overlay"
      >
        {open && (
          <div className="flex max-h-[92dvh] flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
              <h2 id={dialogTitle} className="text-2xl">
                {label}
              </h2>
              <button type="button" className={`flex shrink-0 ${control}`} aria-label={`Close ${label}`} onClick={() => dialog.current?.close()}>
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <ul className="grid gap-4 overflow-y-auto bg-sunken p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {listings.map((listing) => (
                <li key={listing.id} className="flex [&>article]:w-full">
                  {/* The same listings as the row: their impressions were counted there. */}
                  <ListingCard listing={listing} isNew={newIds.includes(listing.id)} periods={periods} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </dialog>
    </div>
  );
}
