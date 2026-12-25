"use client";

import { CalendarCheck, Clock, Eye, FileCheck2, Home, Inbox, MessageSquare, Percent, Route, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { useCallback } from "react";
import { Bars, Kpi, KpiGrid, MetricPerDayChart, Panel, StatsLoading, TabEmpty, useAsync } from "@/components/dashboard/dashboard-charts";
import type { AdminOverview } from "@/lib/api/admin";
import { getAdminAnalytics, getOrganisationAnalytics, type AdminAnalytics, type OrganisationAnalytics } from "@/lib/api/analytics";
import { ANALYTICS_ROLES, hasPlatformRole, type User } from "@/lib/api/auth";
import type { Dashboard } from "@/lib/api/dashboard";
import { getLeadFunnel, type LeadFunnelReport } from "@/lib/api/lead-funnel";
import { formatCount, formatRate } from "@/lib/analytics/report";
import { formatDuration, formatShare, funnelApiQuery, SELLER_TARGET, shareValue, utcToday } from "@/lib/lead-funnel";

/**
 * The reports behind the portal dashboards and their "Overview" tabs: the
 * handful of figures that matter to the person's role for the last 30 days,
 * with the main chart. Every figure comes from a report the API already
 * scopes to the caller (their organisation, their own listings, an
 * administrator's countries), so nothing here works out who may see what. A
 * report the caller may not read, or that fails, leaves its part out.
 */

const PERIOD = { period: "30d" } as const;
const VIEWS_NOUN = { one: "listing view", many: "listing views" };

// ---- Professionals and owners who advertise ----------------------------------------------

export type ProfessionalReports = {
  /** False when the person has neither report (nothing to load or show). */
  wanted: boolean;
  loading: boolean;
  views: OrganisationAnalytics | null;
  funnel: LeadFunnelReport | null;
  analyticsHref: string;
  funnelHref: string;
  /** Whose figures these are, for the heading. */
  scope: string;
};

/**
 * The two 30-day reports of a professional: how their listings were seen and
 * how their requests were handled. An organisation member gets their
 * organisation's (an agent only their own listings: the API scopes it); an
 * owner without an organisation gets their own requests. Read once for the
 * whole dashboard, so changing tab never asks again.
 */
export function useProfessionalReports(data: Dashboard): ProfessionalReports {
  const organisation = data.organisations[0] ?? null;
  const funnelTarget = organisation ? organisation.id : data.direct_owner ? SELLER_TARGET : null;
  const wantsFunnel = data.capabilities.receives_requests && funnelTarget !== null;
  const wantsViews = organisation !== null && data.capabilities.manages_listings;

  const loadFunnel = useCallback(async () => {
    const query = funnelApiQuery({ period: "30d", org: funnelTarget ?? undefined }, utcToday());
    return wantsFunnel && funnelTarget && query ? getLeadFunnel(funnelTarget, query) : null;
  }, [wantsFunnel, funnelTarget]);
  const organisationId = organisation?.id ?? null;
  const loadViews = useCallback(async () => (wantsViews && organisationId ? getOrganisationAnalytics(organisationId, PERIOD) : null), [wantsViews, organisationId]);

  const funnelState = useAsync(loadFunnel);
  const viewsState = useAsync(loadViews);
  return {
    wanted: wantsFunnel || wantsViews,
    loading: funnelState.loading || viewsState.loading,
    views: viewsState.data,
    funnel: funnelState.data,
    analyticsHref: organisation ? `/agent/analytics?org=${organisation.id}` : "/agent/analytics",
    funnelHref: `/agent/requests/funnel${funnelTarget ? `?org=${funnelTarget}` : ""}`,
    scope: organisation ? `${organisation.name}, last 30 days` : "Last 30 days",
  };
}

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

/** The professional's headline figures, the views chart and the request funnel. */
export function ProfessionalOverview({ reports }: { reports: ProfessionalReports }) {
  const { views, funnel, analyticsHref, funnelHref } = reports;
  if (!reports.wanted) return null;
  if (reports.loading) return <StatsLoading label="Loading your figures" />;
  if (!views && !funnel) {
    return <TabEmpty title="No figures yet">Your listing views and requests for the last 30 days appear here once there are some.</TabEmpty>;
  }
  const kpis = funnel ? funnelKpis(funnel) : null;

  return (
    <>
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
              <Kpi icon={Clock} label="Typical first response" value={kpis.firstResponse} note="Half were answered faster" href={funnelHref} />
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
      <div className="grid gap-4 xl:grid-cols-5">
        {views && <MetricPerDayChart className={funnel && funnel.received > 0 ? "xl:col-span-3" : "xl:col-span-5"} kind="line" report={views} metric="views" title="Listing views per day" noun={VIEWS_NOUN} href={analyticsHref} hrefLabel="Listing analytics" />}
        {funnel && funnel.received > 0 && (
          <Panel className={views ? "xl:col-span-2" : "xl:col-span-5"} title="From request to deal" intro="How many requests reached each step." href={funnelHref} hrefLabel="Lead conversion">
            <Bars
              items={funnel.steps.map((step) => ({
                key: step.step,
                label: step.label,
                value: step.reached,
                note: shareValue(step.conversion_from_received) !== null && step.step !== "RECEIVED" ? formatShare(step.conversion_from_received) : null,
              }))}
            />
          </Panel>
        )}
      </div>
    </>
  );
}

// ---- Administrators ---------------------------------------------------------------------

/** The platform's 30-day listing analytics, for the administrator roles that may read them. Read once for the whole dashboard. */
export function useAdminViews(user: User): { loading: boolean; views: AdminAnalytics | null } {
  const mayReadAnalytics = hasPlatformRole(user, ANALYTICS_ROLES);
  const loadViews = useCallback(async () => (mayReadAnalytics ? getAdminAnalytics(PERIOD) : null), [mayReadAnalytics]);
  const state = useAsync(loadViews);
  return { loading: state.loading, views: state.data };
}

const countOf = (rows: { status: string; count: number }[] | undefined, status: string) => rows?.find((row) => row.status === status)?.count ?? 0;

/**
 * The administrator's headline figures from the overview each role is given
 * (accounts, applications, listings, requests), the views chart for the roles
 * that may read analytics, and where every request stands.
 */
export function AdminOverviewStats({ overview, views }: { overview: AdminOverview; views: AdminAnalytics | null }) {
  const { accounts, verifications, listings, requests } = overview;
  if (!accounts && !verifications && !listings && !requests && !views) return null;
  const stages = requests && requests.by_stage.some((stage) => stage.count > 0) ? requests.by_stage : null;

  return (
    <>
      <KpiGrid>
        {accounts && (
          <li>
            <Kpi icon={Users} label="Accounts" count={accounts.total} note={`${formatCount(accounts.last_30_days)} new in 30 days`} href="/admin/users" />
          </li>
        )}
        {verifications && (
          <li>
            <Kpi icon={ShieldCheck} label="Applications to check" count={verifications.waiting} note="Professionals waiting" href="/admin/verifications" />
          </li>
        )}
        {listings && (
          <li>
            <Kpi icon={Home} label="Listings live" count={countOf(listings.by_status, "PUBLISHED")} note={`${formatCount(listings.total)} listings in all`} href="/admin/listings" />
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
            <Kpi icon={Route} label="Routing exceptions" count={requests.routing_exceptions.open} note="Requests nobody received" href="/admin/routing-exceptions" />
          </li>
        )}
        {views && (
          <>
            <li>
              <Kpi icon={Eye} label="Listing views, 30 days" count={views.totals.views} note={`${formatCount(views.totals.unique_views)} unique`} href="/admin/analytics" />
            </li>
            <li>
              <Kpi icon={MessageSquare} label="Enquiries, 30 days" count={views.totals.enquiries} note={formatRate(views.conversion) ? `${formatRate(views.conversion)} of views` : "No views yet"} href="/admin/analytics" />
            </li>
          </>
        )}
      </KpiGrid>
      {(views || stages) && (
        <div className="grid gap-4 xl:grid-cols-5">
          {views && <MetricPerDayChart className={stages ? "xl:col-span-3" : "xl:col-span-5"} kind="line" report={views} metric="views" title="Listing views per day" noun={VIEWS_NOUN} href="/admin/analytics" hrefLabel="Analytics" />}
          {stages && (
            <Panel className={views ? "xl:col-span-2" : "xl:col-span-5"} title="Requests by stage" intro="Where every request stands now.">
              <Bars items={stages.map((stage) => ({ key: stage.stage, label: stage.label, value: stage.count }))} />
            </Panel>
          )}
        </div>
      )}
    </>
  );
}

/** Accounts by role, for the administrator's insights tab. Null when the role has no accounts section. */
export function AccountsByRole({ overview }: { overview: AdminOverview }) {
  const rows = (overview.accounts?.by_role ?? []).filter((row) => row.status === "ACTIVE" && row.count > 0).sort((a, b) => b.count - a.count).slice(0, 8);
  if (rows.length === 0) return null;
  return (
    <Panel title="Accounts by role" intro="Active roles, largest first." href="/admin/users" hrefLabel="Accounts">
      <Bars items={rows.map((row) => ({ key: `${row.role}-${row.status}`, label: row.label, value: row.count }))} />
    </Panel>
  );
}
