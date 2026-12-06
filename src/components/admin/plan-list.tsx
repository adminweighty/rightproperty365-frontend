"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { RoleGate } from "@/components/admin/admin-gate";
import { FoundingOfferCard } from "@/components/admin/founding-offer-card";
import { BackLink, ChipNav, EmptyState, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { hasPlatformRole, PLAN_MANAGE_ROLES, SUBSCRIPTION_READ_ROLES, titleFromCode, type User } from "@/lib/api/auth";
import { adminListPlans, adminLoadFeeSchedule, type FeeScheduleResult, type SubscriptionPlan } from "@/lib/api/subscriptions";
import { actionMessage, formatDay, PERIODS, PLAN_CATEGORIES, planCategory, priceWords, SUBSCRIBER_KIND_LABELS, unitRange } from "@/lib/subscriptions";

const PATH = "/admin/subscription-plans";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "ACTIVE", label: "Offered" },
  { key: "RETIRED", label: "Retired" },
] as const;

const periodRank = (period: string) => (PERIODS as readonly string[]).indexOf(period);

/** "USD 15.00 per property a month · USD 28.50 per property for 2 months", by currency, shortest period first. */
export function pricesText(plan: Pick<SubscriptionPlan, "prices" | "unit_label">): string {
  return [...plan.prices]
    .sort((a, b) => a.currency_code.localeCompare(b.currency_code) || periodRank(a.period) - periodRank(b.period))
    .map((price) => priceWords(price, plan))
    .join(" · ");
}

/** "Unlimited", "10", or "Not set" for the plan's MAX_ACTIVE_LISTINGS. */
export function listingLimitText(plan: Pick<SubscriptionPlan, "features">): string {
  const feature = plan.features.find((item) => item.code === "MAX_ACTIVE_LISTINGS");
  if (!feature) return "Not set";
  return feature.limit === null ? "Unlimited" : String(feature.limit);
}

/** "Founding USD 199.00 quarterly" for the prices that have a founding price. */
const foundingText = (plan: SubscriptionPlan) =>
  plan.prices
    .filter((price) => price.founding_amount)
    .map((price) => `Founding ${priceWords({ ...price, amount: price.founding_amount! }, plan)}`)
    .join(", ");

function Plans({ user, roleLabels }: { user: User; roleLabels: Record<string, string> }) {
  const params = useSearchParams();
  const filter = FILTERS.find((item) => item.key === params.get("status")) ?? FILTERS[0];
  const { state, reload } = useApi(adminListPlans);
  const manages = hasPlatformRole(user, PLAN_MANAGE_ROLES);
  const plans =
    state.status === "ready" ? state.data.plans.filter((plan) => filter.key === "all" || plan.status === filter.key) : [];
  const groups = PLAN_CATEGORIES.map((category) => ({ category, plans: plans.filter((plan) => planCategory(plan) === category.code) })).filter(
    (group) => group.plans.length > 0,
  );
  // Loading the fees schedule.
  const [loading, setLoading] = useState(false);
  const [retireOthers, setRetireOthers] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | undefined>();
  const [loadedSchedule, setLoadedSchedule] = useState<FeeScheduleResult | null>(null);
  const result = useRef<HTMLDivElement>(null);

  async function loadSchedule() {
    setBusy(true);
    setLoadError(undefined);
    const answer = await adminLoadFeeSchedule(retireOthers);
    setBusy(false);
    if (!answer.ok) {
      setLoadError(actionMessage(answer.failure));
      return;
    }
    setLoading(false);
    setLoadedSchedule(answer.data.schedule);
    requestAnimationFrame(() => result.current?.focus());
    reload();
  }

  return (
    <>
      <BackLink href="/admin">Administration</BackLink>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Fees and packages</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Everything that is charged for: listing plans per property, directory profiles, seeker plans, checks and add-ons.
            The same in every country. Nothing is paid on the site: each request is an invoice, and it starts only when an
            administrator records the payment. A retired package is no longer offered; what was already taken runs to its end.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/admin/subscriptions" variant="secondary">
            Subscriptions
          </ButtonLink>
          {manages && (
            <Button
              variant="secondary"
              onClick={() => {
                setLoadError(undefined);
                setLoading(true);
              }}
            >
              Load the fees schedule
            </Button>
          )}
          {manages && (
            <ButtonLink href={`${PATH}/new`}>
              <Plus className="size-4" aria-hidden="true" />
              New package
            </ButtonLink>
          )}
        </div>
      </div>
      <div ref={result} tabIndex={-1} aria-live="polite" className="outline-none">
        {loadedSchedule && (
          <Alert tone="success" title={`The fees schedule of ${formatDay(loadedSchedule.version)} is loaded.`} className="mt-6">
            <p>
              {loadedSchedule.created} created, {loadedSchedule.updated} updated, {loadedSchedule.retired} retired.
              {loadedSchedule.skipped.length > 0 && ` Left as they are because they are retired: ${loadedSchedule.skipped.join(", ")}.`}
            </p>
          </Alert>
        )}
      </div>
      <FoundingOfferCard canEdit={manages} />
      <div className="mt-8">
        <ChipNav
          label="Package status"
          items={FILTERS.map((item) => ({
            key: item.key,
            href: item.key === "all" ? PATH : `${PATH}?status=${item.key}`,
            label: item.label,
            current: item.key === filter.key,
          }))}
        />
      </div>
      <div className="mt-6">
        {state.status === "loading" && <LoadingBlock label="Loading the packages" rows={3} />}
        {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
        {state.status === "ready" && plans.length === 0 && (
          <EmptyState
            title="No packages here"
            action={manages ? <ButtonLink href={`${PATH}/new`} variant="secondary">Create a package</ButtonLink> : undefined}
          />
        )}
        {groups.map(({ category, plans: list }) => (
          <section key={category.code} aria-labelledby={`plans-${category.code}`} className="mt-8 first:mt-0">
            <h2 id={`plans-${category.code}`} className="font-sans text-lg font-semibold tracking-normal">
              {category.label} <span className="font-normal text-muted">({list.length})</span>
            </h2>
          <Card padded={false} className="mt-3">
            <ul className="divide-y divide-line">
              {list.map((plan) => (
                <li key={plan.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <Link href={`${PATH}/${plan.id}`} className="min-h-11 content-center font-medium text-primary-ink hover:underline">
                        {plan.name}
                      </Link>
                      <Badge tone={plan.status === "ACTIVE" ? "success" : "warning"}>{plan.status === "ACTIVE" ? "Offered" : "Retired"}</Badge>
                      <Badge tone="neutral">{SUBSCRIBER_KIND_LABELS[plan.subscriber_kind] ?? plan.subscriber_kind}</Badge>
                      {plan.offer_ends_on && <Badge tone="info">Until {formatDay(plan.offer_ends_on)}</Badge>}
                    </p>
                    <p className="text-sm text-muted">
                      For {plan.eligible_roles.map((role) => roleLabels[role] ?? titleFromCode(role)).join(", ") || "no roles"}
                    </p>
                    <p className="text-sm text-ink">{pricesText(plan) || "No prices"}</p>
                    <p className="text-xs text-subtle">
                      {plan.unit_label
                        ? unitRange(plan) || `Any number of ${plan.unit_label}s`
                        : planCategory(plan) === "LISTINGS"
                          ? `Live listings: ${listingLimitText(plan)}`
                          : "A flat price"}
                      {foundingText(plan) && ` · ${foundingText(plan)}`}
                    </p>
                  </div>
                  <ButtonLink href={`${PATH}/${plan.id}`} size="sm" variant="secondary">
                    {manages && plan.status === "ACTIVE" ? "Edit" : "View"}
                    <span className="sr-only"> {plan.name}</span>
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </Card>
          </section>
        ))}
      </div>

      <ConfirmDialog
        open={loading}
        title="Load the fees schedule?"
        confirmLabel="Yes, load it"
        busyLabel="Loading…"
        tone="primary"
        busy={busy}
        error={loadError}
        onCancel={() => setLoading(false)}
        onConfirm={() => void loadSchedule()}
      >
        <p>
          Every line of the fees and pricing schedule is written as a package: new ones are created, and those already loaded are set back
          to the schedule&apos;s prices and wording. Requests and subscriptions already made keep what they were invoiced.
        </p>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-ink">
          <input type="checkbox" className="size-5 accent-primary" checked={retireOthers} onChange={(event) => setRetireOthers(event.currentTarget.checked)} />
          Retire the packages that are not in the schedule
        </label>
      </ConfirmDialog>
    </>
  );
}

/** `/admin/subscription-plans` (read: SUPER_ADMIN, FINANCE_ADMIN, PLATFORM_ADMIN, SUPPORT). */
export function PlanList({ roleLabels }: { roleLabels: Record<string, string> }) {
  return (
    <RoleGate roles={SUBSCRIPTION_READ_ROLES} what="the pricing packages">
      {(user) => <Plans user={user} roleLabels={roleLabels} />}
    </RoleGate>
  );
}
