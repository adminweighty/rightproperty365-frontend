"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Bars, Panel, useAsync, type BarItem } from "@/components/dashboard/dashboard-stats";
import { Card } from "@/components/ui/card";
import type { AdminOverview } from "@/lib/api/admin";
import { adminReportSummary, type ReportSection } from "@/lib/api/admin-reports";
import type { AdminAnalytics, AnalyticsDay, AnalyticsReport, AnalyticsTotals, OrganisationAnalytics } from "@/lib/api/analytics";
import { hasPlatformRole, REPORT_ROLES, titleFromCode, type User } from "@/lib/api/auth";
import type { LeadFunnelReport } from "@/lib/api/lead-funnel";
import { breakdown, columnLayout, dayLong, dayShort, DEVICE_LABELS, fillDays, formatCount, formatRate, niceScale, seriesSummary, SOURCE_LABELS, yFor } from "@/lib/analytics/report";
import { cn } from "@/lib/cn";
import { addDays, formatDuration, formatShare, FUNNEL_REQUEST_TYPE_LABELS, utcToday } from "@/lib/lead-funnel";
import { formatAmount } from "@/lib/subscriptions";

/**
 * The business-intelligence part of a dashboard: the charts under the
 * headline figures. Every chart shows one measure in one colour (columns over
 * time, ranked bars for a comparison), so none needs a legend and none has
 * two scales. Each is drawn only when its report has something to show, and
 * every figure is also text: a number beside its bar, a table under a chart.
 */

// ---- One measure per day ------------------------------------------------------------------

const CHART_HEIGHT = 180;
const AXIS_WIDTH = 40;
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

type Metric = keyof AnalyticsTotals;

/** True when the report's days carry this measure at all (older API builds send views only). */
const hasDaily = (report: AnalyticsReport, metric: Metric) => report.daily.some((day) => typeof day[metric] === "number");

/** One measure per day as columns, with the day under the pointer read out above the plot and the figures as a table. */
function MetricPerDayChart({ report, metric, title, noun }: { report: AnalyticsReport; metric: Metric; title: string; noun: { one: string; many: string } }) {
  const titleId = useId();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const valueOf = (day: AnalyticsDay) => day[metric] ?? 0;
  const days = fillDays(report.daily, report.from, report.to, (date) => ({ date }));
  const summary = seriesSummary(days.map((day) => ({ date: day.date, value: valueOf(day) })), noun);
  const scale = niceScale(Math.max(0, ...days.map(valueOf)));
  const plotWidth = Math.max(0, width - AXIS_WIDTH);
  const bars = columnLayout(days.map(valueOf), { width: plotWidth, height: CHART_HEIGHT, max: scale.max, gap: days.length > 20 ? 2 : 6 });
  const labelled = new Set(days.length <= 3 ? days.map((_, index) => index) : [0, Math.floor((days.length - 1) / 2), days.length - 1]);
  const hovered = hover !== null ? days[hover] : null;
  const word = (count: number) => (count === 1 ? noun.one : noun.many);

  return (
    <section aria-labelledby={titleId} className="h-full">
      <Card className="h-full">
        <h3 id={titleId} className="font-sans text-lg font-semibold tracking-normal">
          {title}
        </h3>
        <p className="mt-1 text-sm text-muted">{summary}</p>
        {days.length > 0 && (
          <figure className="mt-3">
            <div ref={ref} className="relative w-full">
              <p aria-hidden="true" className="h-5 text-sm text-muted">
                {hovered ? `${dayLong(hovered.date)}: ${formatCount(valueOf(hovered))} ${word(valueOf(hovered))}` : ""}
              </p>
              {width > 0 && (
                <svg role="img" aria-label={summary} width={width} height={CHART_HEIGHT + AXIS_BOTTOM + 8} className="block overflow-visible" onPointerLeave={() => setHover(null)}>
                  <g transform="translate(0 8)">
                    {scale.ticks.map((tick) => {
                      const y = yFor(tick, scale.max, CHART_HEIGHT);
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
                      {bars.map((bar, index) => {
                        const slot = plotWidth / days.length;
                        return (
                          <g key={days[index].date}>
                            {bar.height > 0 && (
                              <path d={roundedTop(bar.x, bar.y, bar.width, bar.height, Math.min(4, bar.width / 2))} className={cn("fill-primary transition-opacity", hover !== null && hover !== index && "opacity-60")} />
                            )}
                            {/* A hit area the full height of the plot, wider than thin bars. */}
                            <rect x={index * slot} y={0} width={slot} height={CHART_HEIGHT} fill="transparent" onPointerEnter={() => setHover(index)} onPointerDown={() => setHover(index)} />
                            {labelled.has(index) && (
                              <text
                                x={index * slot + slot / 2}
                                y={CHART_HEIGHT + 18}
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
                    <line x1={AXIS_WIDTH} x2={width} y1={CHART_HEIGHT} y2={CHART_HEIGHT} className="stroke-line-strong" strokeWidth={1} />
                  </g>
                </svg>
              )}
            </div>
            <figcaption className="sr-only">{summary} The figures are in the table that follows.</figcaption>
          </figure>
        )}
        {days.length > 0 && (
          <details className="mt-3">
            <summary className="min-h-11 cursor-pointer content-center font-medium text-primary-ink">Show the figures as a table</summary>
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
      </Card>
    </section>
  );
}

// ---- Shared panels --------------------------------------------------------------------------

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="text-2xl">
          {title}
        </h2>
        <p className="text-sm text-muted">{note}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}

const some = (items: BarItem[]) => items.some((item) => item.value > 0);

function TopListings({ report, href }: { report: OrganisationAnalytics | AdminAnalytics; href: string }) {
  const items = report.top_listings
    .filter((row) => row.views > 0)
    .slice(0, 6)
    .map((row) => ({ key: row.listing_id, label: row.title || row.reference || "Untitled listing", value: row.views, note: `${formatCount(row.enquiries)} ${row.enquiries === 1 ? "enquiry" : "enquiries"}` }));
  if (items.length === 0) return null;
  return (
    <Panel title="Most viewed listings" intro="Views in the last 30 days, with the enquiries each brought." href={href} hrefLabel="All listings">
      <Bars items={items} />
    </Panel>
  );
}

/** A breakdown's rows as bars, largest first, each with its share of the total. */
const shares = (rows: AnalyticsReport["sources"], labels: Record<string, string>): BarItem[] =>
  breakdown(rows, labels).map((row) => ({ key: row.key, label: row.label, value: row.count, note: formatRate(row.share) }));

function TrafficPanels({ report, href }: { report: AnalyticsReport; href: string }) {
  const sources = shares(report.sources, SOURCE_LABELS);
  const devices = shares(report.devices, DEVICE_LABELS);
  return (
    <>
      {sources.length > 0 && (
        <Panel title="Where views came from" intro="Listing views by how the visitor arrived." href={href} hrefLabel="Analytics">
          <Bars items={sources} />
        </Panel>
      )}
      {devices.length > 0 && (
        <Panel title="Phones and computers" intro="Listing views by the kind of device." href={href} hrefLabel="Analytics">
          <Bars items={devices} />
        </Panel>
      )}
    </>
  );
}

// ---- Professionals ----------------------------------------------------------------------------

/** The four ways a request was answered, as counts that add up to the requests received. */
function responseBuckets(funnel: LeadFunnelReport): BarItem[] {
  const time = funnel.response_time;
  const withinHour = time.within_1h;
  const withinDay = Math.max(0, time.within_24h - time.within_1h);
  const later = Math.max(0, time.responded - time.within_24h);
  const share = (count: number) => (funnel.received > 0 ? formatRate(count / funnel.received) : null);
  return [
    { key: "1h", label: "Within an hour", value: withinHour, note: share(withinHour) },
    { key: "24h", label: "Within a day", value: withinDay, note: share(withinDay) },
    { key: "later", label: "After a day", value: later, note: share(later) },
    { key: "never", label: "Not answered yet", value: time.never_responded, note: share(time.never_responded) },
  ];
}

const agentNote = (row: { converted: number; conversion_rate: string | null; median_first_response_minutes: number | null }) =>
  [`${formatCount(row.converted)} converted${formatShare(row.conversion_rate) ? ` (${formatShare(row.conversion_rate)})` : ""}`, formatDuration(row.median_first_response_minutes) && `answers in ${formatDuration(row.median_first_response_minutes)}`]
    .filter(Boolean)
    .join(", ");

/**
 * For professionals and owners who advertise: when enquiries came in, which
 * listings and campaigns brought them, where the views came from, who in the
 * team handled the requests and how fast they were answered.
 */
export function ProfessionalBi({ views, funnel, analyticsHref, funnelHref }: { views: OrganisationAnalytics | null; funnel: LeadFunnelReport | null; analyticsHref: string; funnelHref: string }) {
  const agents = funnel ? funnel.by_agent.filter((row) => row.received > 0).sort((a, b) => b.received - a.received).slice(0, 8).map((row) => ({ key: row.user_id ?? "unassigned", label: row.name, value: row.received, note: agentNote(row) })) : [];
  const types = funnel ? funnel.by_request_type.filter((row) => row.received > 0).sort((a, b) => b.received - a.received).map((row) => ({ key: row.request_type, label: row.label || FUNNEL_REQUEST_TYPE_LABELS[row.request_type] || row.request_type, value: row.received, note: `${formatCount(row.converted)} converted` })) : [];
  const campaigns = funnel?.by_campaign ? funnel.by_campaign.filter((row) => row.campaign && row.received > 0).slice(0, 6).map((row, index) => ({ key: `${row.campaign?.source}-${row.campaign?.campaign}-${index}`, label: `${row.campaign?.campaign} (${row.campaign?.source})`, value: row.received, note: `${formatCount(row.converted)} converted` })) : [];
  const listings = funnel ? funnel.by_listing.filter((row) => row.received > 0 && row.listing).sort((a, b) => b.received - a.received).slice(0, 6).map((row) => ({ key: row.listing_id, label: row.listing?.title ?? "", value: row.received, note: `${formatCount(row.converted)} converted` })) : [];
  const buckets = funnel && funnel.received > 0 ? responseBuckets(funnel) : [];
  const enquiriesChart = views && hasDaily(views, "enquiries") && views.totals.enquiries > 0;
  const anything = enquiriesChart || agents.length > 1 || types.length > 0 || campaigns.length > 0 || listings.length > 0 || buckets.length > 0 || (views && (views.top_listings.length > 0 || views.sources.length > 0));
  if (!anything) return null;

  return (
    <Section title="Business intelligence" note="What is working, last 30 days">
      {enquiriesChart && views && <MetricPerDayChart report={views} metric="enquiries" title="Enquiries per day" noun={{ one: "enquiry", many: "enquiries" }} />}
      {some(buckets) && (
        <Panel title="How fast requests were answered" intro="Of the requests received. A request not answered within a day is at risk." href={funnelHref} hrefLabel="Lead conversion">
          <Bars items={buckets} />
        </Panel>
      )}
      {views && <TopListings report={views} href={analyticsHref} />}
      {listings.length > 0 && (
        <Panel title="Listings that bring requests" intro="Requests received per listing, and how many became a deal." href={funnelHref} hrefLabel="Lead conversion">
          <Bars items={listings} />
        </Panel>
      )}
      {/* One agent is not a comparison: the team panel is for two or more. */}
      {agents.length > 1 && (
        <Panel title="Your team" intro="Requests each person handled, their conversions and typical first response." href={funnelHref} hrefLabel="By agent">
          <Bars items={agents} />
        </Panel>
      )}
      {types.length > 0 && (
        <Panel title="What people ask for" intro="Requests received by kind." href={funnelHref} hrefLabel="Lead conversion">
          <Bars items={types} />
        </Panel>
      )}
      {campaigns.length > 0 && (
        <Panel title="Campaigns" intro="Requests that arrived from a tagged link." href={funnelHref} hrefLabel="Lead conversion">
          <Bars items={campaigns} />
        </Panel>
      )}
      {views && <TrafficPanels report={views} href={analyticsHref} />}
    </Section>
  );
}

// ---- Administrators ---------------------------------------------------------------------------

/** A report section's rows added up per group across countries, largest first. */
function byGroup(section: ReportSection | undefined, label: (group: string) => string): BarItem[] {
  if (!section) return [];
  const totals = new Map<string, number>();
  for (const row of section.rows) totals.set(row.group, (totals.get(row.group) ?? 0) + row.count);
  return [...totals.entries()]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([group, count]) => ({ key: group, label: label(group), value: count }));
}

const groupLabel = (group: string) => (group === "NONE" ? "No role yet" : titleFromCode(group));

/**
 * For administrators: demand over time, how the countries compare, where the
 * supply stands (listings and applications by status), and, for the roles
 * that may read the reports, sign-ups, subscriptions and money received.
 */
export function AdminBi({ user, overview, views }: { user: User; overview: AdminOverview; views: AdminAnalytics | null }) {
  const mayReadReports = hasPlatformRole(user, REPORT_ROLES);
  const loadSummary = useCallback(async () => {
    const today = utcToday();
    return mayReadReports ? adminReportSummary({ from: addDays(today, -29), to: today }) : null;
  }, [mayReadReports]);
  const summary = useAsync(loadSummary).data;

  const markets = views ? views.markets.filter((row) => row.totals.views > 0).sort((a, b) => b.totals.views - a.totals.views).slice(0, 8).map((row) => ({ key: row.market_code, label: row.market_code, value: row.totals.views, note: `${formatCount(row.totals.enquiries)} enquiries` })) : [];
  const listingStatus = (overview.listings?.by_status ?? []).filter((row) => row.count > 0).map((row) => ({ key: row.status, label: row.label, value: row.count }));
  const applicationStatus = (overview.verifications?.by_status ?? []).filter((row) => row.count > 0).map((row) => ({ key: row.status, label: row.label, value: row.count }));
  const newUsers = byGroup(summary?.new_users, groupLabel);
  const subscriptions = byGroup(summary?.subscriptions, titleFromCode);
  const revenue = (summary?.revenue ?? []).filter((row) => row.payments > 0);
  const enquiriesChart = views && hasDaily(views, "enquiries") && views.totals.enquiries > 0;
  const anything = enquiriesChart || markets.length > 0 || listingStatus.length > 0 || applicationStatus.length > 0 || newUsers.length > 0 || subscriptions.length > 0 || revenue.length > 0;
  if (!anything) return null;

  return (
    <Section title="Business intelligence" note="Demand, supply and money, last 30 days">
      {enquiriesChart && views && <MetricPerDayChart report={views} metric="enquiries" title="Enquiries per day" noun={{ one: "enquiry", many: "enquiries" }} />}
      {/* One country is not a comparison. */}
      {markets.length > 1 && (
        <Panel title="Countries compared" intro="Listing views per country, with the enquiries they brought." href="/admin/analytics" hrefLabel="Analytics">
          <Bars items={markets} />
        </Panel>
      )}
      {revenue.length > 0 && (
        <Panel title="Money received" intro="Payments administrators recorded, per currency. Currencies are never added together." href="/admin/reports" hrefLabel="Reports">
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {revenue.map((row) => (
              <div key={`${row.currency_code}-${row.market_code ?? "all"}`} className="rounded-md border border-line p-3">
                <dt className="text-sm text-muted">
                  {row.currency_code}
                  {row.market_code ? `, ${row.market_code}` : ""}
                </dt>
                <dd className="mt-0.5 text-2xl font-bold tabular-nums text-ink">{formatAmount(row.total, row.currency_code)}</dd>
                <dd className="text-xs text-subtle">
                  {formatCount(row.payments)} {row.payments === 1 ? "payment" : "payments"}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}
      {newUsers.length > 0 && (
        <Panel title="New accounts by role" intro="Who signed up in the last 30 days." href="/admin/reports" hrefLabel="Reports">
          <Bars items={newUsers} />
        </Panel>
      )}
      {subscriptions.length > 0 && (
        <Panel title="Subscriptions taken" intro="Subscriptions started in the last 30 days, by status." href="/admin/subscriptions" hrefLabel="Subscriptions">
          <Bars items={subscriptions} />
        </Panel>
      )}
      {listingStatus.length > 0 && (
        <Panel title="Listings by status" intro="Every listing on the platform, where it stands now." href="/admin/listings" hrefLabel="Listing reviews">
          <Bars items={listingStatus} />
        </Panel>
      )}
      {applicationStatus.length > 0 && (
        <Panel title="Applications by status" intro="Professionals' verification applications." href="/admin/verifications" hrefLabel="Verifications">
          <Bars items={applicationStatus} />
        </Panel>
      )}
      {views && <TopListings report={views} href="/admin/analytics" />}
      {views && <TrafficPanels report={views} href="/admin/analytics" />}
    </Section>
  );
}
