"use client";

import { ArrowRight, CalendarCheck, Clock, Eye, FileCheck2, Home, Inbox, MessageSquare, Percent, Route, ShieldCheck, TrendingUp, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useId, type ReactNode } from "react";
import { DailyViewsChart } from "@/components/analytics/report-ui";
import { AdminBi, ProfessionalBi } from "@/components/dashboard/dashboard-bi";
import { CountUp } from "@/components/motion/count-up";
import { useApi } from "@/components/portal/use-api";
import { Card } from "@/components/ui/card";
import type { AdminOverview } from "@/lib/api/admin";
import { getAdminAnalytics, getOrganisationAnalytics, type AnalyticsReport } from "@/lib/api/analytics";
import { ANALYTICS_ROLES, hasPlatformRole, type User } from "@/lib/api/auth";
import type { Dashboard } from "@/lib/api/dashboard";
import { getLeadFunnel, type LeadFunnelReport } from "@/lib/api/lead-funnel";
import { formatCount, formatRate } from "@/lib/analytics/report";
import { cn } from "@/lib/cn";
import { formatDuration, formatShare, funnelApiQuery, SELLER_TARGET, shareValue, utcToday } from "@/lib/lead-funnel";

/**
 * The statistics at the top of a dashboard: the handful of figures that
 * matter to the person's role, for the last 30 days, with one chart and one
 * set of bars. Every figure comes from a report the API already scopes to the
 * caller (their organisation, their own listings, an administrator's
 * countries), so nothing here works out who may see what. A report the caller
 * may not read, or that fails, simply leaves its part out: the rest of the
 * dashboard never waits for it.
 */

const PERIOD = { period: "30d" } as const;
const more = "inline-flex items-center gap-1 text-sm font-medium text-primary-ink hover:underline";

/** One headline figure: an icon, the number, what it is, and a line of context. */
function Kpi({ icon: Icon, label, value, count, note, href }: { icon: LucideIcon; label: string; value?: string | null; count?: number; note?: string | null; href?: string }) {
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-ink">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm leading-snug text-muted">{label}</span>
        <span className="mt-0.5 block text-3xl font-bold tabular-nums text-ink">
          {count !== undefined ? <CountUp value={count} /> : (value ?? <span className="text-base font-medium text-muted">Not enough yet</span>)}
        </span>
        {note && <span className="mt-0.5 block text-xs text-subtle">{note}</span>}
      </span>
    </>
  );
  const box = "flex h-full items-start gap-3 rounded-lg border border-line bg-surface p-4 shadow-xs";
  return href ? (
    <Link href={href} className={cn(box, "transition-colors hover:border-primary hover:bg-tint")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

function KpiGrid({ children }: { children: ReactNode }) {
  return <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 [&>li]:contents">{children}</ul>;
}

export type BarItem = { key: string; label: string; value: number; note?: string | null };

/** Labelled horizontal bars against the largest value: the label and number are text, the bar only shows the size. */
export function Bars({ items }: { items: BarItem[] }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ol className="mt-4 space-y-3.5">
      {items.map((item) => (
        <li key={item.key}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className="text-ink">{item.label}</span>
            <span className="font-semibold tabular-nums text-ink">
              {formatCount(item.value)}
              {item.note && <span className="ml-2 text-sm font-normal text-muted">{item.note}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-sunken" aria-hidden="true">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${item.value > 0 ? Math.max(1, Math.round((item.value / max) * 100)) : 0}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Panel({ title, intro, href, hrefLabel, children }: { title: string; intro?: string; href?: string; hrefLabel?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="h-full">
      <Card className="h-full">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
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
      </Card>
    </section>
  );
}

function Heading({ id, children, note }: { id: string; children: ReactNode; note: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id={id} className="text-2xl">
        {children}
      </h2>
      <p className="text-sm text-muted">{note}</p>
    </div>
  );
}

const hasViews = (report: AnalyticsReport) => report.totals.views > 0 || report.daily.some((day) => (day.views ?? 0) > 0);

/** The daily chart (a card with its own heading and table), or a card saying there is nothing to draw yet. */
function ViewsPanel({ report, href }: { report: AnalyticsReport; href: string }) {
  if (hasViews(report)) return <DailyViewsChart report={report} />;
  return (
    <Panel title="Listing views per day" href={href} hrefLabel="Listing analytics">
      <p className="mt-3 text-muted">No views were counted in the last 30 days. The chart appears once a published listing is opened.</p>
    </Panel>
  );
}

// ---- Professionals and owners who advertise ----------------------------------------------

function funnelKpis(funnel: LeadFunnelReport) {
  const converted = funnel.steps.find((step) => step.step === "CONVERTED");
  return {
    received: funnel.received,
    convertedCount: converted?.reached ?? 0,
    conversion: converted ? formatShare(converted.conversion_from_received) : null,
    firstResponse: formatDuration(funnel.response_time.median_minutes),
    within24h: formatShare(funnel.response_time.within_24h_rate),
    waiting: funnel.response_time.never_responded,
  };
}

/**
 * For agents, agencies, managers, hosts, developers and owners who advertise:
 * how their listings were seen and how their enquiries were handled in the
 * last 30 days. An organisation member sees their organisation's figures (an
 * agent only their own listings: the API scopes it); an owner without an
 * organisation sees their own requests.
 */
export function ProfessionalStats({ data }: { data: Dashboard }) {
  const id = useId();
  const organisation = data.organisations[0] ?? null;
  const funnelTarget = organisation ? organisation.id : data.direct_owner ? SELLER_TARGET : null;
  const wantsFunnel = data.capabilities.receives_requests && funnelTarget !== null;
  const wantsViews = organisation !== null && data.capabilities.manages_listings;

  const loadFunnel = useCallback(async () => {
    const query = funnelApiQuery({ period: "30d", org: funnelTarget ?? undefined }, utcToday());
    return wantsFunnel && funnelTarget && query ? getLeadFunnel(funnelTarget, query) : null;
  }, [wantsFunnel, funnelTarget]);
  const loadViews = useCallback(async () => (wantsViews && organisation ? getOrganisationAnalytics(organisation.id, PERIOD) : null), [wantsViews, organisation]);

  const funnelState = useAsync(loadFunnel);
  const viewsState = useAsync(loadViews);
  const funnel = funnelState.data;
  const views = viewsState.data;
  if (!wantsFunnel && !wantsViews) return null;
  if (funnelState.loading || viewsState.loading) return <StatsLoading id={id} title="Your last 30 days" />;
  if (!funnel && !views) return null;

  const kpis = funnel ? funnelKpis(funnel) : null;
  const funnelHref = `/agent/requests/funnel${funnelTarget ? `?org=${funnelTarget}` : ""}`;
  const analyticsHref = organisation ? `/agent/analytics?org=${organisation.id}` : "/agent/analytics";

  return (
    <section aria-labelledby={id} className="space-y-6">
      <Heading id={id} note={organisation ? `${organisation.name}, last 30 days` : "Last 30 days"}>
        Your last 30 days
      </Heading>
      <KpiGrid>
        {views && (
          <>
            <li>
              <Kpi icon={Eye} label="Listing views" count={views.totals.views} note={`${formatCount(views.totals.unique_views)} unique`} href={analyticsHref} />
            </li>
            <li>
              <Kpi icon={MessageSquare} label="Enquiries from listings" count={views.totals.enquiries} note={formatRate(views.conversion) ? `${formatRate(views.conversion)} of views` : "No views yet"} href={analyticsHref} />
            </li>
          </>
        )}
        {kpis && (
          <>
            <li>
              <Kpi icon={Inbox} label="Requests received" count={kpis.received} note={kpis.waiting > 0 ? `${formatCount(kpis.waiting)} not answered yet` : "All answered"} href="/agent/requests" />
            </li>
            <li>
              <Kpi icon={TrendingUp} label="Converted to a deal" count={kpis.convertedCount} note={kpis.conversion ? `${kpis.conversion} of requests` : "No requests yet"} href={funnelHref} />
            </li>
            <li>
              <Kpi icon={Clock} label="Typical first response" value={kpis.firstResponse} note="Half of requests were answered faster" href={funnelHref} />
            </li>
            <li>
              <Kpi icon={Percent} label="Answered within a day" value={kpis.within24h} note="Of the requests received" href={funnelHref} />
            </li>
          </>
        )}
        {views && (
          <>
            <li>
              <Kpi icon={Home} label="Saved by seekers" count={views.totals.saves} note="Added to a shortlist" href={analyticsHref} />
            </li>
            <li>
              <Kpi icon={CalendarCheck} label="Viewings confirmed" count={views.totals.appointments_confirmed} note={`${formatCount(views.totals.viewing_requests)} requested`} href="/agent/appointments" />
            </li>
          </>
        )}
      </KpiGrid>
      {(views || (funnel && funnel.received > 0)) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {views && <ViewsPanel report={views} href={analyticsHref} />}
          {funnel && funnel.received > 0 && (
            <Panel title="From request to deal" intro="How many requests reached each step." href={funnelHref} hrefLabel="Lead conversion">
              <Bars
                items={funnel.steps.map((step) => ({
                  key: step.step,
                  label: step.label,
                  value: step.reached,
                  note: shareValue(step.conversion_from_received) !== null && step.step !== "RECEIVED" ? `${formatShare(step.conversion_from_received)} of received` : null,
                }))}
              />
            </Panel>
          )}
        </div>
      )}
      <ProfessionalBi views={views} funnel={funnel} analyticsHref={analyticsHref} funnelHref={funnelHref} />
    </section>
  );
}

// ---- Administrators ---------------------------------------------------------------------

const countOf = (rows: { status: string; count: number }[] | undefined, status: string) => rows?.find((row) => row.status === status)?.count ?? 0;

/**
 * For administrators: the platform at a glance from the overview each role is
 * given (accounts, applications, listings, requests), and, for the roles that
 * may read analytics, how listings were seen in the last 30 days.
 */
export function AdminStats({ user, overview }: { user: User; overview: AdminOverview }) {
  const id = useId();
  const mayReadAnalytics = hasPlatformRole(user, ANALYTICS_ROLES);
  const loadViews = useCallback(async () => (mayReadAnalytics ? getAdminAnalytics(PERIOD) : null), [mayReadAnalytics]);
  const viewsState = useAsync(loadViews);
  const views = viewsState.data;
  const { accounts, verifications, listings, requests } = overview;
  if (!accounts && !verifications && !listings && !requests && !views) return null;

  const live = countOf(listings?.by_status, "PUBLISHED");
  return (
    <section aria-labelledby={id} className="space-y-6">
      <Heading id={id} note="Today, and the last 30 days">
        The platform at a glance
      </Heading>
      <KpiGrid>
        {accounts && (
          <li>
            <Kpi icon={Users} label="Accounts" count={accounts.total} note={`${formatCount(accounts.last_30_days)} new in 30 days, ${formatCount(accounts.last_7_days)} in 7`} href="/admin/users" />
          </li>
        )}
        {verifications && (
          <li>
            <Kpi icon={ShieldCheck} label="Applications to check" count={verifications.waiting} note="Professionals waiting to be verified" href="/admin/verifications" />
          </li>
        )}
        {listings && (
          <li>
            <Kpi icon={Home} label="Listings live" count={live} note={`${formatCount(listings.total)} listings in all`} href="/admin/listings" />
          </li>
        )}
        {listings && (
          <li>
            <Kpi icon={FileCheck2} label="Listings to review" count={countOf(listings.by_status, "PENDING_REVIEW")} note="Submitted and waiting" href="/admin/listings?status=PENDING_REVIEW" />
          </li>
        )}
        {requests && (
          <li>
            <Kpi icon={Inbox} label="Requests in 30 days" count={requests.last_30_days} note={`${formatCount(requests.last_7_days)} in the last 7 days`} />
          </li>
        )}
        {requests && (
          <li>
            <Kpi icon={Route} label="Routing exceptions open" count={requests.routing_exceptions.open} note="Requests nobody received" href="/admin/routing-exceptions" />
          </li>
        )}
        {views && (
          <>
            <li>
              <Kpi icon={Eye} label="Listing views in 30 days" count={views.totals.views} note={`${formatCount(views.totals.unique_views)} unique`} href="/admin/analytics" />
            </li>
            <li>
              <Kpi icon={MessageSquare} label="Enquiries in 30 days" count={views.totals.enquiries} note={formatRate(views.conversion) ? `${formatRate(views.conversion)} of views` : "No views yet"} href="/admin/analytics" />
            </li>
          </>
        )}
      </KpiGrid>
      {(views || requests || accounts) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {views && <ViewsPanel report={views} href="/admin/analytics" />}
          {requests && requests.by_stage.some((stage) => stage.count > 0) && (
            <Panel title="Requests by stage" intro="Where every request stands now.">
              <Bars items={requests.by_stage.map((stage) => ({ key: stage.stage, label: stage.label, value: stage.count }))} />
            </Panel>
          )}
          {accounts && accounts.by_role.some((row) => row.count > 0) && (
            <Panel title="Accounts by role" intro="Active roles, largest first." href="/admin/users" hrefLabel="Accounts">
              <Bars
                items={accounts.by_role
                  .filter((row) => row.status === "ACTIVE" && row.count > 0)
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 8)
                  .map((row) => ({ key: `${row.role}-${row.status}`, label: row.label, value: row.count }))}
              />
            </Panel>
          )}
        </div>
      )}
      <AdminBi user={user} overview={overview} views={views} />
    </section>
  );
}

// ---- Loading ------------------------------------------------------------------------------

function StatsLoading({ id, title }: { id: string; title: string }) {
  return (
    <section aria-labelledby={id} aria-busy="true" className="space-y-4">
      <h2 id={id} className="text-2xl">
        {title}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-24 rounded-lg bg-sunken" />
        ))}
      </div>
    </section>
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
