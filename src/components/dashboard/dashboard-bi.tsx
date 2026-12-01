"use client";

import { useCallback } from "react";
import { AccountsByRole } from "@/components/dashboard/dashboard-stats";
import { Bars, CardGrid, hasDaily, MetricPerDayChart, Panel, TabEmpty, useAsync, type BarItem } from "@/components/dashboard/dashboard-charts";
import type { AdminOverview } from "@/lib/api/admin";
import { adminReportSummary, type ReportSection } from "@/lib/api/admin-reports";
import type { AdminAnalytics, AnalyticsReport, OrganisationAnalytics } from "@/lib/api/analytics";
import { hasPlatformRole, REPORT_ROLES, titleFromCode, type User } from "@/lib/api/auth";
import type { LeadFunnelReport } from "@/lib/api/lead-funnel";
import { breakdown, DEVICE_LABELS, formatCount, formatRate, SOURCE_LABELS } from "@/lib/analytics/report";
import { countryName } from "@/lib/format";
import { addDays, formatDuration, formatShare, FUNNEL_REQUEST_TYPE_LABELS, utcToday } from "@/lib/lead-funnel";
import { formatAmount } from "@/lib/subscriptions";

/**
 * The business-intelligence part of a dashboard: the charts of its
 * "Performance" or "Insights" tab. Every chart shows one measure in one colour (columns over
 * time, ranked bars for a comparison), so none needs a legend and none has
 * two scales. Each is drawn only when its report has something to show, and
 * every figure is also text: a number beside its bar, a table under a chart.
 */

// ---- Shared panels --------------------------------------------------------------------------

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
  if (!anything) {
    return <TabEmpty title="Nothing to chart yet">Charts of your enquiries, listings, team and traffic appear here once the last 30 days have some activity.</TabEmpty>;
  }

  return (
    <CardGrid>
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
    </CardGrid>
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

  const markets = views ? views.markets.filter((row) => row.totals.views > 0).sort((a, b) => b.totals.views - a.totals.views).slice(0, 8).map((row) => ({ key: row.market_code, label: countryName(row.market_code), value: row.totals.views, note: `${formatCount(row.totals.enquiries)} enquiries` })) : [];
  const listingStatus = (overview.listings?.by_status ?? []).filter((row) => row.count > 0).map((row) => ({ key: row.status, label: row.label, value: row.count }));
  const applicationStatus = (overview.verifications?.by_status ?? []).filter((row) => row.count > 0).map((row) => ({ key: row.status, label: row.label, value: row.count }));
  const newUsers = byGroup(summary?.new_users, groupLabel);
  const subscriptions = byGroup(summary?.subscriptions, titleFromCode);
  const revenue = (summary?.revenue ?? []).filter((row) => row.payments > 0);
  const enquiriesChart = views && hasDaily(views, "enquiries") && views.totals.enquiries > 0;
  const anything = enquiriesChart || markets.length > 0 || listingStatus.length > 0 || applicationStatus.length > 0 || newUsers.length > 0 || subscriptions.length > 0 || revenue.length > 0;
  if (!anything) {
    return <TabEmpty title="Nothing to chart yet">Charts of demand, countries, sign-ups and money appear here once the last 30 days have some activity.</TabEmpty>;
  }

  return (
    <CardGrid>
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
                  {row.market_code ? `, ${countryName(row.market_code)}` : ""}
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
      <AccountsByRole overview={overview} />
    </CardGrid>
  );
}
