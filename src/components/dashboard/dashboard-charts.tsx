"use client";

import { ArrowRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CountUp } from "@/components/motion/count-up";
import { useApi } from "@/components/portal/use-api";
import { ExportButtons } from "@/components/ui/export-buttons";
import type { AnalyticsDay, AnalyticsReport, AnalyticsTotals } from "@/lib/api/analytics";
import { columnLayout, dayLong, dayShort, fillDays, formatCount, niceScale, seriesSummary, yFor } from "@/lib/analytics/report";
import { cn } from "@/lib/cn";

/**
 * What the portal dashboards are drawn with: the welcome band, the tabs,
 * the headline figures, the cards and the two kinds of chart (one measure
 * per day as columns; a comparison as ranked bars). Every chart shows one
 * measure in one colour, so none needs a legend and none has two scales, and
 * every figure is also text: a number beside its bar, a table under a chart.
 * Everything here works from 320px wide: grids fold to one or two columns,
 * the tabs scroll sideways, and charts are drawn to the width they are given.
 */

const card = "rounded-xl border border-line bg-surface shadow-sm";
const more = "inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary-ink hover:underline";

// ---- Welcome band ---------------------------------------------------------------------------

/** The band at the top of a dashboard: who is signed in, what the page is, and a few facts or actions on the right. */
export function DashboardHero({ eyebrow, title, text, children, aside }: { eyebrow: string; title: string; text?: string | null; children?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-brand-deep px-5 py-6 text-on-brand shadow-md sm:px-8 sm:py-8">
      {/* Two soft discs behind the words: decoration only. */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-brand opacity-60" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-24 size-56 rounded-full bg-brand-accent opacity-20" />
      <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0 max-w-2xl">
          <p className="text-sm font-semibold text-brand-accent">{eyebrow}</p>
          <h1 className="enter-rise mt-1 text-3xl text-on-brand sm:text-4xl">{title}</h1>
          {text && <p className="mt-2 text-on-brand/85">{text}</p>}
          {children && <div className="mt-4">{children}</div>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </div>
  );
}

/** A fact on the welcome band: a number and what it counts. */
export function HeroFact({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
      <p className="text-2xl font-bold tabular-nums text-on-brand">{value}</p>
      <p className="text-xs text-on-brand/85">{label}</p>
    </div>
  );
}

// ---- Tabs -----------------------------------------------------------------------------------

export type DashboardTab = { id: string; label: string; icon: LucideIcon; /** A count on the tab, shown when above zero. */ count?: number; content: ReactNode };

/**
 * The dashboard's sections as tabs, so the page is read one part at a time
 * and not as one long scroll. The tab in `?tab=` is opened first and the
 * address follows the tab, so a tab can be linked to. Arrow keys move between
 * tabs; on a narrow screen the row scrolls sideways. Only the open tab's
 * content is drawn.
 */
export function DashboardTabs({ tabs, label }: { tabs: DashboardTab[]; label: string }) {
  const base = useId();
  const [chosen, setChosen] = useState<string | null>(null);
  const buttons = useRef<Map<string, HTMLButtonElement>>(new Map());

  // The tab named in the address, read in the browser after the first paint.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab");
    if (wanted) queueMicrotask(() => setChosen(wanted));
  }, []);

  const active = tabs.find((tab) => tab.id === chosen) ?? tabs[0];
  const select = useCallback(
    (id: string, focus = false) => {
      setChosen(id);
      const url = new URL(window.location.href);
      if (id === tabs[0]?.id) url.searchParams.delete("tab");
      else url.searchParams.set("tab", id);
      window.history.replaceState(window.history.state, "", url);
      if (focus) buttons.current.get(id)?.focus();
    },
    [tabs],
  );
  if (!active) return null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 print:hidden">
      <div
        role="tablist"
        aria-label={label}
        className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        onKeyDown={(event) => {
          const index = tabs.findIndex((tab) => tab.id === active.id);
          const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
          if (next === null) return;
          event.preventDefault();
          select(tabs[(next + tabs.length) % tabs.length].id, true);
        }}
      >
        <div className="flex gap-1 rounded-xl border border-line bg-surface p-1 shadow-xs">
          {tabs.map((tab) => {
            const on = tab.id === active.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                ref={(element) => {
                  if (element) buttons.current.set(tab.id, element);
                  else buttons.current.delete(tab.id);
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${tab.id}`}
                aria-selected={on}
                aria-controls={`${base}-panel-${tab.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => select(tab.id)}
                className={cn(
                  "flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors",
                  on ? "bg-primary text-on-primary shadow-sm" : "text-muted hover:bg-sunken hover:text-ink",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={cn("rounded-full px-2 py-0.5 text-xs tabular-nums", on ? "bg-white/20 text-on-primary" : "bg-primary-soft text-primary-ink")}>{formatCount(tab.count)}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <ExportButtons name={`dashboard-${active.id}`} />
      </div>
      {/* On paper the tab row is gone, so the page says which part this is. */}
      <p className="hidden text-lg font-semibold text-ink print:block">{active.label}</p>
      <div role="tabpanel" id={`${base}-panel-${active.id}`} aria-labelledby={`${base}-tab-${active.id}`} tabIndex={-1} className="mt-6 space-y-6 outline-none">
        {active.content}
      </div>
    </div>
  );
}

// ---- Headline figures -----------------------------------------------------------------------

/** One headline figure: what it is, the number, a line of context, and an icon. A link when there is a page behind it. */
export function Kpi({ icon: Icon, label, value, count, note, href }: { icon: LucideIcon; label: string; value?: string | null; count?: number; note?: string | null; href?: string }) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium leading-snug text-muted">{label}</span>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
          <Icon className="size-[1.125rem]" aria-hidden="true" />
        </span>
      </span>
      <span className="mt-2 block text-3xl font-bold tabular-nums tracking-tight text-ink sm:text-4xl">
        {count !== undefined ? <CountUp value={count} /> : (value ?? <span className="text-base font-medium text-muted">Not enough yet</span>)}
      </span>
      {note && <span className="mt-1 block text-xs text-subtle">{note}</span>}
    </>
  );
  const box = cn(card, "flex h-full flex-col p-4 sm:p-5");
  return href ? (
    <Link href={href} className={cn(box, "transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md motion-reduce:hover:translate-y-0")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

/** Two figures across on a phone, four on a wide screen. */
export function KpiGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 [&>li]:contents">{children}</ul>;
}

// ---- Cards and ranked bars ------------------------------------------------------------------

export function Panel({ title, intro, href, hrefLabel, className, children }: { title: string; intro?: string; href?: string; hrefLabel?: string; className?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn(card, "h-full p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={id} className="font-sans text-lg font-semibold tracking-normal">
          {title}
        </h3>
        {href && (
          <Link href={href} className={more}>
            {hrefLabel ?? "Full report"} <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
      {children}
    </section>
  );
}

export type BarItem = { key: string; label: string; value: number; note?: string | null };

/** Labelled horizontal bars against the largest value: the label and number are text, the bar only shows the size. */
export function Bars({ items }: { items: BarItem[] }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ol className="mt-5 space-y-4">
      {items.map((item) => (
        <li key={item.key}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className="min-w-0 break-words text-sm font-medium text-ink">{item.label}</span>
            <span className="text-base font-bold tabular-nums text-ink">
              {formatCount(item.value)}
              {item.note && <span className="ml-2 text-xs font-normal text-muted">{item.note}</span>}
            </span>
          </div>
          <div className="mt-2 h-3 rounded-full bg-sunken" aria-hidden="true">
            <div className="h-3 rounded-full bg-primary" style={{ width: `${item.value > 0 ? Math.max(2, Math.round((item.value / max) * 100)) : 0}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A grid of cards under a heading: one column on a phone, two from `lg`. */
export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 lg:grid-cols-2">{children}</div>;
}

// ---- One measure per day --------------------------------------------------------------------

const AXIS_WIDTH = 44;
const AXIS_BOTTOM = 28;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A column with its top corners rounded and its foot square on the baseline. */
function roundedTop(x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.max(0, Math.min(radius, height));
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

export type Metric = keyof AnalyticsTotals;

/** True when the report's days carry this measure at all (older API builds send views only). */
export const hasDaily = (report: AnalyticsReport, metric: Metric) => report.daily.some((day) => typeof day[metric] === "number");

/**
 * One measure per day as columns: the total large above the plot, the day
 * under the pointer (or finger) read out, and the figures as a table.
 */
export function MetricPerDayChart({ report, metric, title, noun, href, hrefLabel, height = 260, className, kind = "columns" }: { report: AnalyticsReport; metric: Metric; title: string; noun: { one: string; many: string }; href?: string; hrefLabel?: string; height?: number; className?: string; /** Columns for counts that are few per day; a line for a busier measure, where the shape over time is the point. */ kind?: "columns" | "line" }) {
  const titleId = useId();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const valueOf = (day: AnalyticsDay) => day[metric] ?? 0;
  const days = fillDays(report.daily, report.from, report.to, (date) => ({ date }));
  const summary = seriesSummary(days.map((day) => ({ date: day.date, value: valueOf(day) })), noun);
  const total = days.reduce((sum, day) => sum + valueOf(day), 0);
  const scale = niceScale(Math.max(0, ...days.map(valueOf)));
  const plotWidth = Math.max(0, width - AXIS_WIDTH);
  const bars = columnLayout(days.map(valueOf), { width: plotWidth, height, max: scale.max, gap: days.length > 20 ? 3 : 8 });
  const labelled = new Set(days.length <= 3 ? days.map((_, index) => index) : [0, Math.floor((days.length - 1) / 2), days.length - 1]);
  const hovered = hover !== null ? days[hover] : null;
  const word = (count: number) => (count === 1 ? noun.one : noun.many);
  // The line runs through the middle of each day's slot.
  const slotWidth = days.length > 0 ? plotWidth / days.length : 0;
  const points = days.map((day, index) => ({ x: index * slotWidth + slotWidth / 2, y: yFor(valueOf(day), scale.max, height) }));
  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join("");
  const areaPath = points.length > 1 ? `${linePath}L${points[points.length - 1].x.toFixed(1)},${height}L${points[0].x.toFixed(1)},${height}Z` : "";

  return (
    <section aria-labelledby={titleId} className={cn(card, "h-full p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={titleId} className="font-sans text-lg font-semibold tracking-normal">
          {title}
        </h3>
        {href && (
          <Link href={href} className={more}>
            {hrefLabel ?? "Full report"} <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-3xl font-bold tabular-nums tracking-tight text-ink">{formatCount(total)}</span>
        <span className="text-sm text-muted">
          {word(total)} in {days.length} {days.length === 1 ? "day" : "days"}
        </span>
      </p>
      {days.length > 0 && (
        <figure className="mt-3">
          <div ref={ref} className="relative w-full">
            <p aria-hidden="true" className="h-5 text-sm font-medium text-primary-ink">
              {hovered ? `${dayLong(hovered.date)}: ${formatCount(valueOf(hovered))} ${word(valueOf(hovered))}` : ""}
            </p>
            {width > 0 && (
              <svg role="img" aria-label={summary} width={width} height={height + AXIS_BOTTOM + 8} className="block touch-pan-y overflow-visible" onPointerLeave={() => setHover(null)}>
                <g transform="translate(0 8)">
                  {scale.ticks.map((tick) => {
                    const y = yFor(tick, scale.max, height);
                    return (
                      <g key={tick}>
                        <line x1={AXIS_WIDTH} x2={width} y1={y} y2={y} className="stroke-line" strokeWidth={1} />
                        <text x={AXIS_WIDTH - 8} y={y} dy="0.32em" textAnchor="end" className="fill-muted text-xs tabular-nums">
                          {formatCount(tick)}
                        </text>
                      </g>
                    );
                  })}
                  <g transform={`translate(${AXIS_WIDTH} 0)`}>
                    {kind === "line" && points.length > 1 && (
                      <>
                        <path d={areaPath} className="fill-primary opacity-10" />
                        <path d={linePath} fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" className="stroke-primary" />
                      </>
                    )}
                    {kind === "line" && hover !== null && points[hover] && (
                      <>
                        <line x1={points[hover].x} x2={points[hover].x} y1={0} y2={height} className="stroke-line-strong" strokeWidth={1} />
                        {/* A ring in the card's colour keeps the dot clear of the line under it. */}
                        <circle cx={points[hover].x} cy={points[hover].y} r={6} className="fill-primary stroke-surface" strokeWidth={2} />
                      </>
                    )}
                    {bars.map((bar, index) => {
                      const slot = plotWidth / days.length;
                      return (
                        <g key={days[index].date}>
                          {kind === "columns" && bar.height > 0 && (
                            <path d={roundedTop(bar.x, bar.y, bar.width, bar.height, Math.min(4, bar.width / 2))} className={cn("fill-primary transition-opacity", hover !== null && hover !== index && "opacity-45")} />
                          )}
                          {/* A hit area the full height of the plot, wider than thin columns. */}
                          <rect x={index * slot} y={0} width={slot} height={height} fill="transparent" onPointerEnter={() => setHover(index)} onPointerDown={() => setHover(index)} />
                          {labelled.has(index) && (
                            <text
                              x={index * slot + slot / 2}
                              y={height + 18}
                              textAnchor={index === 0 && days.length > 3 ? "start" : index === days.length - 1 && days.length > 3 ? "end" : "middle"}
                              className="fill-muted text-xs"
                            >
                              {dayShort(days[index].date)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                  <line x1={AXIS_WIDTH} x2={width} y1={height} y2={height} className="stroke-line-strong" strokeWidth={1} />
                </g>
              </svg>
            )}
          </div>
          <figcaption className="sr-only">{summary} The figures are in the table that follows.</figcaption>
        </figure>
      )}
      {days.length > 0 && (
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-primary-ink">Show the figures as a table</summary>
          <div className="mt-2 max-h-80 overflow-auto">
            <table className="w-full min-w-60 text-left text-sm">
              <caption className="sr-only">{title}</caption>
              <thead className="sticky top-0 border-b border-line bg-surface text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">Day</th>
                  <th scope="col" className="py-2 text-right font-medium capitalize">{noun.many}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {days.map((day) => (
                  <tr key={day.date}>
                    <th scope="row" className="py-2 pr-4 font-normal text-ink">{dayLong(day.date)}</th>
                    <td className="py-2 text-right tabular-nums text-ink">{formatCount(valueOf(day))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}

// ---- Parts of a whole -----------------------------------------------------------------------

/**
 * The colours of a donut's parts, in a fixed order (never by size, so a part
 * keeps its colour when the figures change): the brand indigo, then four
 * hues chosen to stay apart for people with colour-vision differences
 * (checked with the data-viz palette validator on a white card). Three of
 * them are light against white, which is why every part is also named with
 * its number in the list beside the ring. "Other" is always grey.
 */
const PART_COLOURS = ["#4a2fe0", "#eb6834", "#1baf7a", "#eda100", "#e87ba4"];
const OTHER_COLOUR = "#8b90a0";
const MAX_PARTS = 5;

/** At most five parts: the four largest and the rest as "Other" when there are more. Parts of zero are dropped. */
function partsOf(items: BarItem[]): (BarItem & { colour: string })[] {
  const shown = items.filter((item) => item.value > 0);
  const sorted = [...shown].sort((a, b) => b.value - a.value);
  const keep = sorted.length > MAX_PARTS ? sorted.slice(0, MAX_PARTS - 1) : sorted;
  // Colours follow the caller's order, so "Phones" is the same colour on every dashboard.
  const ordered = shown.filter((item) => keep.includes(item)).map((item, index) => ({ ...item, colour: PART_COLOURS[index % PART_COLOURS.length] }));
  const rest = sorted.slice(keep.length).reduce((sum, item) => sum + item.value, 0);
  return rest > 0 ? [...ordered, { key: "other", label: "Other", value: rest, colour: OTHER_COLOUR }] : ordered;
}

/**
 * One whole split into a few parts, as a ring with the total in the middle
 * and, beside it, each part's name, number and share. For up to five parts
 * that add up to something meaningful (devices, sources, statuses); a
 * comparison of many things is ranked bars instead. The ring is decoration
 * for a screen reader: the list carries every figure.
 */
export function DonutChart({ title, intro, items, totalLabel, href, hrefLabel }: { title: string; intro?: string; items: BarItem[]; /** What the total in the middle counts: "views", "requests". */ totalLabel: string; href?: string; hrefLabel?: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const parts = partsOf(items);
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  // A small gap in the card's colour between neighbours, so two parts never touch.
  const gap = parts.length > 1 ? 3 : 0;
  const lengthOf = (value: number) => (total > 0 ? (value / total) * circumference : 0);
  // Each part starts where the ones before it end.
  const arcs = parts.map((part, index) => ({
    ...part,
    dash: Math.max(0, lengthOf(part.value) - gap),
    start: parts.slice(0, index).reduce((sum, earlier) => sum + lengthOf(earlier.value), 0),
  }));
  const focus = parts.find((part) => part.key === hover) ?? null;

  return (
    <Panel title={title} intro={intro} href={href} hrefLabel={hrefLabel}>
      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
        <div className="relative size-44 shrink-0">
          <svg viewBox="0 0 140 140" className="size-full -rotate-90" aria-hidden="true">
            <circle cx={70} cy={70} r={radius} fill="none" strokeWidth={20} className="stroke-sunken" />
            {arcs.map((arc) => (
              <circle
                key={arc.key}
                cx={70}
                cy={70}
                r={radius}
                fill="none"
                stroke={arc.colour}
                strokeWidth={hover === arc.key ? 24 : 20}
                strokeDasharray={`${arc.dash} ${circumference - arc.dash}`}
                strokeDashoffset={-arc.start}
                className={cn("transition-[stroke-width,opacity] duration-150", hover !== null && hover !== arc.key && "opacity-40")}
                onPointerEnter={() => setHover(arc.key)}
                onPointerLeave={() => setHover(null)}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold tabular-nums tracking-tight text-ink">{formatCount(focus ? focus.value : total)}</span>
            <span className="max-w-24 text-xs leading-tight text-muted">{focus ? focus.label : totalLabel}</span>
          </div>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-1">
          {parts.map((part) => (
            <li
              key={part.key}
              className={cn("flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors", hover === part.key && "bg-sunken")}
              onPointerEnter={() => setHover(part.key)}
              onPointerLeave={() => setHover(null)}
            >
              <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: part.colour }} />
              <span className="min-w-0 flex-1 break-words text-sm text-ink">{part.label}</span>
              <span className="text-sm font-bold tabular-nums text-ink">{formatCount(part.value)}</span>
              <span className="w-12 text-right text-xs tabular-nums text-muted">{total > 0 ? `${Math.round((part.value / total) * 100)}%` : ""}</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

// ---- Loading and optional reports -------------------------------------------------------------

export function StatsLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl bg-surface motion-reduce:animate-none" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-surface motion-reduce:animate-none" />
    </div>
  );
}

/** Words for a tab that has nothing to show yet. */
export function TabEmpty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={cn(card, "p-8 text-center")}>
      <p className="font-sans text-lg font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-muted">{children}</p>
    </div>
  );
}

/** A report that may be absent: `null` from the loader (not asked for) or a failure both read as "no data". */
export function useAsync<T>(load: () => Promise<{ ok: true; data: T } | { ok: false } | null>): { loading: boolean; data: T | null } {
  const wrapped = useCallback(async () => {
    const result = await load();
    return { ok: true as const, status: 200, data: result && result.ok ? result.data : null };
  }, [load]);
  const { state } = useApi<T | null>(wrapped);
  return { loading: state.status === "loading", data: state.status === "ready" ? state.data : null };
}
