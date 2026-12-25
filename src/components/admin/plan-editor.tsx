"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { RoleGate } from "@/components/admin/admin-gate";
import { BackLink, formatWhen, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, fieldDescribedBy, Input, Textarea } from "@/components/ui/field";
import { SearchableSelect, type SelectOption } from "@/components/ui/searchable-select";
import {
  hasPlatformRole,
  PLAN_MANAGE_ROLES,
  SUBSCRIPTION_READ_ROLES,
  titleFromCode,
  type User,
} from "@/lib/api/auth";
import type { ApiResult } from "@/lib/api/http";
import {
  adminCreatePlan,
  adminGetPlan,
  adminListPlans,
  adminRetirePlan,
  adminUpdatePlan,
  type FeatureCode,
  type PlanCategory,
  type PlanPrice,
  type PlanSubscriberKind,
  type SubscriptionPeriod,
  type SubscriptionPlan,
  type SubscriptionPlanInput,
} from "@/lib/api/subscriptions";
import { actionMessage, AMOUNT_PATTERN, FEATURE_LABELS, fieldText, PERIODS, periodWithLength, PLAN_CATEGORIES, toCents } from "@/lib/subscriptions";
import { cn } from "@/lib/cn";
import { PACKAGE_CODE } from "@/lib/packages";

const PATH = "/admin/subscription-plans";
const LIMIT_MAX = 1_000_000;
const BENEFITS_MAX = 20;

type Props = {
  /** Absent for a new plan. */
  planId?: string;
  /** code -> label of the `account_roles` reference set. */
  roleLabels: Record<string, string>;
  currencies: SelectOption[];
};

type Loaded = { featureCodes: FeatureCode[]; roles: string[]; plan: SubscriptionPlan | null };

type FeatureDraft = { value: string; unlimited: boolean };
/** One price: a currency, a period and an amount, with the founding price beside it (API 0.63.0). */
type PriceRow = { key: string; currency: string; period: SubscriptionPeriod; amount: string; founding: string };
type BenefitRow = { key: string; text: string };

type Draft = {
  name: string;
  description: string;
  kind: PlanSubscriberKind;
  /** API 0.70.0: what kind of fee it is, what the price is per ("" for a flat price), how many can be bought, and the offer's last day. */
  category: PlanCategory;
  unitLabel: string;
  minUnits: string;
  maxUnits: string;
  offerEndsOn: string;
  roles: string[];
  features: Record<string, FeatureDraft>;
  benefits: BenefitRow[];
  prices: PriceRow[];
  sortOrder: string;
  packageCode: string;
};

type Errors = Partial<
  Record<
    "name" | "description" | "subscriber_kind" | "eligible_roles" | "features" | "benefits" | "prices" | "sort_order" | "package_code" | "category" | "unit_label" | "min_units" | "max_units" | "offer_ends_on",
    string
  >
>;

let rowCount = 0;
const rowKey = () => `row-${(rowCount += 1)}`;

const KIND_OPTIONS = [
  { value: "INDIVIDUAL", label: "For a person" },
  { value: "ORGANISATION", label: "For an organisation (its principal takes it)" },
  { value: "ANY", label: "For a person, or an organisation they run" },
];

const CATEGORY_OPTIONS = PLAN_CATEGORIES.map((item) => ({ value: item.code, label: item.label }));
const PERIOD_OPTIONS = PERIODS.map((value) => ({ value, label: periodWithLength(value) }));
const UNITS_MAX = 100_000;
const newPrice = (currency = "USD"): PriceRow => ({ key: rowKey(), currency, period: "MONTHLY", amount: "", founding: "" });

/** MAX_ACTIVE_LISTINGS first, then the API's order. */
const orderedCodes = (codes: FeatureCode[]) =>
  ["MAX_ACTIVE_LISTINGS" as FeatureCode, ...codes.filter((code) => code !== "MAX_ACTIVE_LISTINGS")];

function toDraft(plan: SubscriptionPlan | null, codes: FeatureCode[]): Draft {
  const features: Record<string, FeatureDraft> = {};
  for (const code of orderedCodes(codes)) {
    const feature = plan?.features.find((item) => item.code === code);
    features[code] = { value: feature && feature.limit !== null ? String(feature.limit) : "", unlimited: Boolean(feature && feature.limit === null) };
  }
  const rank = (period: string) => (PERIODS as readonly string[]).indexOf(period);
  const prices: PriceRow[] = [...(plan?.prices ?? [])]
    .sort((a, b) => a.currency_code.localeCompare(b.currency_code) || rank(a.period) - rank(b.period))
    .map((price) => ({ key: rowKey(), currency: price.currency_code, period: price.period, amount: price.amount, founding: price.founding_amount ?? "" }));
  return {
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    kind: plan?.subscriber_kind ?? "INDIVIDUAL",
    category: plan?.category ?? "LISTINGS",
    unitLabel: plan?.unit_label ?? "",
    minUnits: plan?.unit_label ? String(plan.min_units ?? 1) : "",
    maxUnits: plan?.unit_label && plan.max_units ? String(plan.max_units) : "",
    offerEndsOn: plan?.offer_ends_on ?? "",
    roles: plan?.eligible_roles ?? [],
    features,
    benefits: (plan?.benefits ?? []).map((text) => ({ key: rowKey(), text })),
    prices: prices.length > 0 ? prices : [newPrice()],
    sortOrder: plan ? String(plan.sort_order) : "",
    packageCode: plan?.package_code ?? "",
  };
}

/** The input for the API, or the problems to fix first. */
function validate(draft: Draft, hadPackageCode = false): { input: SubscriptionPlanInput; errors: Errors } {
  const errors: Errors = {};
  const name = draft.name.trim();
  if (!name) errors.name = "Enter the plan's name.";
  else if (name.length > 120) errors.name = "Use 120 characters or fewer.";
  const description = draft.description.trim();
  if (description.length > 2000) errors.description = "Use 2000 characters or fewer.";
  if (draft.roles.length === 0) errors.eligible_roles = "Choose at least one role the plan is offered to.";

  const unitLabel = draft.unitLabel.trim().toLowerCase();
  if (unitLabel.length > 30) errors.unit_label = "Use 30 characters or fewer, for example property.";
  const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);
  const minUnits = unitLabel ? (draft.minUnits.trim() ? whole(draft.minUnits) : 1) : 1;
  const maxUnits = unitLabel ? (draft.maxUnits.trim() ? whole(draft.maxUnits) : 0) : 0;
  if (minUnits === null || minUnits < 1 || minUnits > UNITS_MAX) errors.min_units = `Enter a whole number from 1 to ${UNITS_MAX.toLocaleString("en-GB")}, or leave it empty for 1.`;
  else if (maxUnits === null || maxUnits > UNITS_MAX || (maxUnits !== 0 && maxUnits < minUnits)) {
    errors.max_units = "Enter a whole number that is not below the fewest, or leave it empty for no upper limit.";
  }
  const offerEndsOn = draft.offerEndsOn.trim();
  if (offerEndsOn && !/^\d{4}-\d{2}-\d{2}$/.test(offerEndsOn)) errors.offer_ends_on = "Choose a date, or leave it empty.";
  // The listing limit of a listing plan priced per property is the quantity paid for: the API sets it.
  const perUnitListings = draft.category === "LISTINGS" && Boolean(unitLabel);

  const features: { code: string; limit: number | null }[] = [];
  for (const [code, feature] of Object.entries(draft.features)) {
    if (code === "MAX_ACTIVE_LISTINGS" && (perUnitListings || draft.category !== "LISTINGS")) continue;
    if (feature.unlimited) {
      features.push({ code, limit: null });
      continue;
    }
    const text = feature.value.trim();
    if (!text) {
      if (code === "MAX_ACTIVE_LISTINGS") errors.features ??= "Enter the most active listings, or tick Unlimited.";
      continue;
    }
    const limit = Number(text);
    if (!/^\d+$/.test(text) || limit > LIMIT_MAX) {
      errors.features ??= `${FEATURE_LABELS[code] ?? code}: enter a whole number from 0 to ${LIMIT_MAX.toLocaleString("en-GB")}, or tick Unlimited.`;
      continue;
    }
    features.push({ code, limit });
  }

  const benefits = draft.benefits.map((row) => row.text.trim()).filter(Boolean);
  if (benefits.length > BENEFITS_MAX) errors.benefits = `Use ${BENEFITS_MAX} benefits or fewer.`;
  else if (benefits.some((text) => text.length > 200)) errors.benefits = "Keep each benefit to 200 characters or fewer.";

  const prices: PlanPrice[] = [];
  const seen = new Set<string>();
  for (const row of draft.prices) {
    const amount = row.amount.trim();
    const founding = row.founding.trim();
    if (!amount && !founding) continue;
    const words = `${row.currency || "A price"} ${periodWithLength(row.period).toLowerCase()}`;
    if (!/^[A-Z]{3}$/.test(row.currency)) {
      errors.prices ??= "Choose the currency of each price.";
      continue;
    }
    if (seen.has(`${row.currency} ${row.period}`)) {
      errors.prices ??= `${words} is listed twice. Use one row per currency and period.`;
      continue;
    }
    seen.add(`${row.currency} ${row.period}`);
    const cents = toCents(amount);
    if (!AMOUNT_PATTERN.test(amount) || cents === null || cents <= 0) {
      errors.prices ??= `${words}: enter an amount above 0 with at most two decimals, for example 30.00.`;
      continue;
    }
    if (!founding) {
      prices.push({ currency_code: row.currency, period: row.period, amount });
      continue;
    }
    const foundingCents = toCents(founding);
    if (!AMOUNT_PATTERN.test(founding) || foundingCents === null || foundingCents <= 0 || foundingCents >= cents) {
      errors.prices ??= `${words} founding price: enter an amount above 0 and below the price.`;
      continue;
    }
    prices.push({ currency_code: row.currency, period: row.period, amount, founding_amount: founding });
  }
  if (prices.length === 0) errors.prices ??= "Enter at least one price.";

  const sortText = draft.sortOrder.trim();
  if (sortText && !/^-?\d+$/.test(sortText)) errors.sort_order = "Enter a whole number, or leave it empty.";

  // API 0.42.0: "" clears it. Sent only when it is set or was set, so an older API is not sent an unknown field.
  const packageCode = draft.packageCode.trim().toUpperCase();
  if (packageCode && !PACKAGE_CODE.test(packageCode)) {
    errors.package_code = "Use 2 to 32 capital letters, digits or underscores, starting with a letter, for example BUSINESS.";
  }

  return {
    errors,
    input: {
      name,
      description,
      subscriber_kind: draft.kind,
      category: draft.category,
      unit_label: unitLabel,
      min_units: minUnits ?? 1,
      max_units: maxUnits ?? 0,
      offer_ends_on: offerEndsOn,
      eligible_roles: draft.roles,
      features,
      benefits,
      prices,
      ...(sortText && /^-?\d+$/.test(sortText) ? { sort_order: Number(sortText) } : {}),
      ...(packageCode || hadPackageCode ? { package_code: packageCode } : {}),
    },
  };
}

/** Where each problem is shown, in page order, to focus the first. */
const ERROR_TARGETS: [keyof Errors, string][] = [
  ["name", "plan-name"],
  ["description", "plan-description"],
  ["subscriber_kind", "plan-kind"],
  ["category", "plan-category"],
  ["unit_label", "plan-unit"],
  ["min_units", "plan-min-units"],
  ["max_units", "plan-max-units"],
  ["offer_ends_on", "plan-offer-ends"],
  ["eligible_roles", "plan-roles"],
  ["features", "plan-features"],
  ["benefits", "plan-benefits"],
  ["prices", "plan-prices"],
  ["sort_order", "plan-sort"],
  ["package_code", "plan-package"],
];

function focusFirst(errors: Errors) {
  const target = ERROR_TARGETS.find(([key]) => errors[key]);
  if (target) document.getElementById(target[1])?.focus();
}

function GroupError({ id, error }: { id: string; error?: string }) {
  return error ? (
    <p id={`${id}-error`} className="mt-2 text-sm text-danger">
      {error}
    </p>
  ) : null;
}

const legendClass = "font-sans text-lg font-semibold tracking-normal text-ink";
const groupClass = "rounded-lg border border-line p-4 outline-none focus-visible:outline-2 focus-visible:outline-focus";

function Form({
  loaded,
  roleLabels,
  currencies,
  manages,
  onSaved,
}: {
  loaded: Loaded;
  roleLabels: Record<string, string>;
  currencies: SelectOption[];
  manages: boolean;
  onSaved: (plan: SubscriptionPlan) => void;
}) {
  const router = useRouter();
  const created = useSearchParams().get("created") === "1" && Boolean(loaded.plan);
  const plan = loaded.plan;
  const [draft, setDraft] = useState<Draft>(() => toDraft(plan, loaded.featureCodes));
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<{ text: string; traceId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [retiring, setRetiring] = useState(false);
  const [retireBusy, setRetireBusy] = useState(false);
  const [retireError, setRetireError] = useState<string | undefined>();
  const [saved, setSaved] = useState(false);
  const savedRef = useRef<HTMLDivElement>(null);
  const readOnly = !manages || plan?.status === "RETIRED";
  const roleName = (role: string) => roleLabels[role] ?? titleFromCode(role);
  // A role the plan already has is kept in the list even if the API no longer offers it.
  const roleChoices = [...new Set([...loaded.roles, ...draft.roles])];

  const set = (change: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...change }));
    setSaved(false);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly) return;
    const { input, errors: problems } = validate(draft, Boolean(plan?.package_code));
    setErrors(problems);
    setFailure(null);
    if (Object.values(problems).some(Boolean)) {
      focusFirst(problems);
      return;
    }
    setBusy(true);
    const result: ApiResult<{ plan: SubscriptionPlan }> = plan ? await adminUpdatePlan(plan.id, input) : await adminCreatePlan(input);
    setBusy(false);
    if (result.ok) {
      if (!plan) {
        router.replace(`${PATH}/${result.data.plan.id}?created=1`);
        return;
      }
      onSaved(result.data.plan);
      setSaved(true);
      requestAnimationFrame(() => savedRef.current?.focus());
      return;
    }
    const fields = result.failure.fields ?? {};
    const fromApi: Errors = {
      name: fieldText("Name", fields.name),
      description: fieldText("Description", fields.description),
      subscriber_kind: fieldText("Who takes it", fields.subscriber_kind),
      category: fieldText("Category", fields.category),
      unit_label: fieldText("Priced per", fields.unit_label),
      min_units: fieldText("Fewest", fields.min_units),
      max_units: fieldText("Most", fields.max_units),
      offer_ends_on: fieldText("Offer ends on", fields.offer_ends_on),
      eligible_roles: fieldText("Roles", fields.eligible_roles),
      features: fieldText("Limits", fields.features),
      benefits: fieldText("Benefits", fields.benefits),
      prices: fieldText("Prices", fields.prices),
      sort_order: fieldText("Sort order", fields.sort_order),
      package_code: fieldText("Listing package code", fields.package_code),
    };
    if (Object.values(fromApi).some(Boolean)) {
      setErrors(fromApi);
      focusFirst(fromApi);
      return;
    }
    setFailure({ text: actionMessage(result.failure), traceId: result.failure.traceId });
  }

  async function retire() {
    if (!plan) return;
    setRetireBusy(true);
    setRetireError(undefined);
    const result = await adminRetirePlan(plan.id);
    setRetireBusy(false);
    if (result.ok || result.failure.code === "PLAN_RETIRED") {
      setRetiring(false);
      if (result.ok) onSaved(result.data.plan);
      return;
    }
    setRetireError(actionMessage(result.failure));
  }


  return (
    <>
      <BackLink href={PATH}>Subscription plans</BackLink>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {plan && <Badge tone={plan.status === "ACTIVE" ? "success" : "warning"}>{plan.status === "ACTIVE" ? "Offered" : "Retired"}</Badge>}
        {plan && <span className="text-sm text-muted">Updated {formatWhen(plan.updated_at)}</span>}
      </div>
      <h1 className="mt-2 text-3xl md:text-4xl">{plan ? plan.name : "New plan"}</h1>
      {plan?.status === "RETIRED" && (
        <Alert tone="info" title="This plan is retired." className="mt-4">
          It is no longer offered, requested or renewed, and it cannot be changed. Subscriptions already taken run to their end.
        </Alert>
      )}
      {!manages && plan?.status !== "RETIRED" && (
        <p className="mt-2 text-muted">Read-only. Super, Finance and Platform Administrators change packages.</p>
      )}
      {plan && (
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Changes apply to new requests and renewals. Subscriptions already requested keep the name, period and amount they
          were invoiced with.
        </p>
      )}

      <div ref={savedRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {(saved || created) && <Alert tone="success" title={saved ? "The plan was saved." : "The plan was created. It is offered at once."} className="mt-4" />}
      </div>

      <form onSubmit={submit} noValidate className="mt-8 space-y-6">
        <Card className="space-y-4">
          <Field id="plan-name" label="Name" error={errors.name}>
            <Input
              id="plan-name"
              value={draft.name}
              maxLength={120}
              disabled={readOnly}
              onChange={(event) => set({ name: event.target.value })}
              aria-required="true"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={fieldDescribedBy("plan-name", { error: errors.name })}
            />
          </Field>
          <Field id="plan-description" label="Description" optional hint="Shown to professionals choosing a plan." error={errors.description}>
            <Textarea
              id="plan-description"
              rows={3}
              maxLength={2000}
              value={draft.description}
              disabled={readOnly}
              onChange={(event) => set({ description: event.target.value })}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={fieldDescribedBy("plan-description", { hint: "x", error: errors.description })}
            />
          </Field>
          <Field id="plan-kind" label="Who takes it" error={errors.subscriber_kind} className="sm:max-w-md">
            <SearchableSelect
              id="plan-kind"
              options={KIND_OPTIONS}
              value={draft.kind}
              disabled={readOnly}
              onValueChange={(value) => set({ kind: (value || "INDIVIDUAL") as PlanSubscriberKind })}
              aria-invalid={Boolean(errors.subscriber_kind)}
              aria-describedby={fieldDescribedBy("plan-kind", { error: errors.subscriber_kind })}
            />
          </Field>
          <Field
            id="plan-category"
            label="Category"
            hint="An account holds one listing plan at a time, and it sets how many listings can be live. Everything else is held beside it."
            error={errors.category}
            className="sm:max-w-md"
          >
            <SearchableSelect
              id="plan-category"
              options={CATEGORY_OPTIONS}
              value={draft.category}
              disabled={readOnly}
              onValueChange={(value) => set({ category: (value || "LISTINGS") as PlanCategory })}
              aria-invalid={Boolean(errors.category)}
              aria-describedby={fieldDescribedBy("plan-category", { hint: "x", error: errors.category })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="plan-unit" label="Priced per" optional hint="For example property. Empty: one flat price." error={errors.unit_label}>
              <Input
                id="plan-unit"
                maxLength={30}
                value={draft.unitLabel}
                disabled={readOnly}
                onChange={(event) => set({ unitLabel: event.target.value })}
                aria-invalid={Boolean(errors.unit_label)}
                aria-describedby={fieldDescribedBy("plan-unit", { hint: "x", error: errors.unit_label })}
              />
            </Field>
            <Field id="plan-min-units" label="Fewest" optional hint="The smallest quantity." error={errors.min_units}>
              <Input
                id="plan-min-units"
                inputMode="numeric"
                value={draft.unitLabel.trim() ? draft.minUnits : ""}
                disabled={readOnly || !draft.unitLabel.trim()}
                onChange={(event) => set({ minUnits: event.target.value })}
                aria-invalid={Boolean(errors.min_units)}
                aria-describedby={fieldDescribedBy("plan-min-units", { hint: "x", error: errors.min_units })}
              />
            </Field>
            <Field id="plan-max-units" label="Most" optional hint="Empty: no upper limit." error={errors.max_units}>
              <Input
                id="plan-max-units"
                inputMode="numeric"
                value={draft.unitLabel.trim() ? draft.maxUnits : ""}
                disabled={readOnly || !draft.unitLabel.trim()}
                onChange={(event) => set({ maxUnits: event.target.value })}
                aria-invalid={Boolean(errors.max_units)}
                aria-describedby={fieldDescribedBy("plan-max-units", { hint: "x", error: errors.max_units })}
              />
            </Field>
          </div>
          <Field id="plan-offer-ends" label="Offer ends on" optional hint="The last day it can be taken. Afterwards it is no longer shown." error={errors.offer_ends_on} className="sm:max-w-56">
            <Input
              id="plan-offer-ends"
              type="date"
              value={draft.offerEndsOn}
              disabled={readOnly}
              onChange={(event) => set({ offerEndsOn: event.target.value })}
              aria-invalid={Boolean(errors.offer_ends_on)}
              aria-describedby={fieldDescribedBy("plan-offer-ends", { hint: "x", error: errors.offer_ends_on })}
            />
          </Field>
          {plan?.code && (
            <p className="text-sm text-muted">
              This is line <span className="font-mono text-ink">{plan.code}</span> of the fees schedule. Loading the schedule again writes over changes made here.
            </p>
          )}
          <Field id="plan-sort" label="Sort order" optional hint="Lower numbers are listed first." error={errors.sort_order} className="sm:max-w-48">
            <Input
              id="plan-sort"
              inputMode="numeric"
              value={draft.sortOrder}
              disabled={readOnly}
              onChange={(event) => set({ sortOrder: event.target.value })}
              aria-invalid={Boolean(errors.sort_order)}
              aria-describedby={fieldDescribedBy("plan-sort", { hint: "x", error: errors.sort_order })}
            />
          </Field>
          {draft.packageCode && (
            <p className="text-sm text-muted">
              The listing limit below is enforced as listing package <span className="font-mono text-ink">{draft.packageCode}</span>, which follows this
              package automatically.
            </p>
          )}
        </Card>

        <fieldset
          id="plan-roles"
          tabIndex={-1}
          className={groupClass}
          aria-invalid={Boolean(errors.eligible_roles) || undefined}
          aria-describedby={errors.eligible_roles ? "plan-roles-error" : undefined}
        >
          <legend className={cn(legendClass, "px-1")}>Offered to</legend>
          <p className="text-sm text-muted">Only people whose role is approved can take the plan.</p>
          {roleChoices.length === 0 ? (
            <p className="mt-2 text-muted">No roles were sent by the API.</p>
          ) : (
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              {roleChoices.map((role) => (
                <li key={role}>
                  <label className="flex min-h-11 items-center gap-3 text-ink">
                    <input
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={draft.roles.includes(role)}
                      disabled={readOnly}
                      onChange={(event) =>
                        set({ roles: event.currentTarget.checked ? [...draft.roles, role] : draft.roles.filter((item) => item !== role) })
                      }
                    />
                    {roleName(role)}
                  </label>
                </li>
              ))}
            </ul>
          )}
          <GroupError id="plan-roles" error={errors.eligible_roles} />
        </fieldset>

        <fieldset
          id="plan-features"
          tabIndex={-1}
          className={groupClass}
          aria-describedby={errors.features ? "plan-features-error" : undefined}
        >
          <legend className={cn(legendClass, "px-1")}>Limits</legend>
          <p className="text-sm text-muted">
            Leave a limit empty to leave it out of the plan. Only the listing limit of a listing plan is enforced. A listing plan priced per
            property needs none: the limit is the number of properties paid for.
          </p>
          <ul className="mt-3 space-y-3">
            {Object.entries(draft.features)
              .filter(([code]) => code !== "MAX_ACTIVE_LISTINGS" || (draft.category === "LISTINGS" && !draft.unitLabel.trim()))
              .map(([code, feature]) => {
              const id = `feature-${code}`;
              const label = `Most ${(FEATURE_LABELS[code] ?? titleFromCode(code)).toLowerCase()}`;
              return (
                <li key={code} className="flex flex-wrap items-end gap-4">
                  <Field id={id} label={label} optional={code !== "MAX_ACTIVE_LISTINGS"} className="w-48">
                    <Input
                      id={id}
                      inputMode="numeric"
                      value={feature.unlimited ? "" : feature.value}
                      disabled={readOnly || feature.unlimited}
                      placeholder={feature.unlimited ? "Unlimited" : undefined}
                      onChange={(event) => set({ features: { ...draft.features, [code]: { ...feature, value: event.target.value } } })}
                    />
                  </Field>
                  <label className="flex min-h-11 items-center gap-3 text-ink">
                    <input
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={feature.unlimited}
                      disabled={readOnly}
                      onChange={(event) =>
                        set({ features: { ...draft.features, [code]: { ...feature, unlimited: event.currentTarget.checked } } })
                      }
                    />
                    Unlimited<span className="sr-only"> {label.toLowerCase()}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <GroupError id="plan-features" error={errors.features} />
        </fieldset>

        <fieldset
          id="plan-benefits"
          tabIndex={-1}
          className={groupClass}
          aria-describedby={errors.benefits ? "plan-benefits-error" : undefined}
        >
          <legend className={cn(legendClass, "px-1")}>Benefits</legend>
          <p className="text-sm text-muted">Short lines shown with the plan, up to {BENEFITS_MAX}. Empty lines are left out.</p>
          <ol className="mt-3 space-y-3">
            {draft.benefits.map((row, index) => (
              <li key={row.key} className="flex items-end gap-2">
                <Field id={`benefit-${row.key}`} label={`Benefit ${index + 1}`} className="flex-1">
                  <Input
                    id={`benefit-${row.key}`}
                    value={row.text}
                    maxLength={200}
                    disabled={readOnly}
                    onChange={(event) =>
                      set({ benefits: draft.benefits.map((item) => (item.key === row.key ? { ...item, text: event.target.value } : item)) })
                    }
                  />
                </Field>
                {!readOnly && (
                  <Button
                    variant="ghost"
                    className="w-11 px-0"
                    onClick={() => set({ benefits: draft.benefits.filter((item) => item.key !== row.key) })}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    <span className="sr-only">Remove benefit {index + 1}</span>
                  </Button>
                )}
              </li>
            ))}
          </ol>
          {draft.benefits.length === 0 && <p className="mt-2 text-muted">No benefits listed.</p>}
          {!readOnly && draft.benefits.length < BENEFITS_MAX && (
            <Button variant="secondary" className="mt-3" onClick={() => set({ benefits: [...draft.benefits, { key: rowKey(), text: "" }] })}>
              <Plus className="size-4" aria-hidden="true" />
              Add a benefit
            </Button>
          )}
          <GroupError id="plan-benefits" error={errors.benefits} />
        </fieldset>

        <fieldset
          id="plan-prices"
          tabIndex={-1}
          className={groupClass}
          aria-describedby={errors.prices ? "plan-prices-error" : undefined}
        >
          <legend className={cn(legendClass, "px-1")}>Prices</legend>
          <p className="text-sm text-muted">
            One row per currency and period. For a plan priced per unit, enter the price of one unit for the whole period (a month
            at 15.00 is 28.50 for 2 months with 5% off). A country with no price in its own currency is invoiced the US dollar price.
            A founding price is what the first subscribers pay while the founding offer is on; it must be below the price.
          </p>
          <ul className="mt-3 space-y-4">
            {draft.prices.map((row, index) => (
              <li key={row.key} className="grid gap-3 rounded-md bg-sunken p-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1.2fr_1fr_1fr_auto] xl:items-end">
                <Field id={`price-${row.key}-currency`} label="Currency">
                  <SearchableSelect
                    id={`price-${row.key}-currency`}
                    options={currencies}
                    value={row.currency}
                    disabled={readOnly}
                    onValueChange={(value) => set({ prices: draft.prices.map((item) => (item.key === row.key ? { ...item, currency: value } : item)) })}
                  />
                </Field>
                <Field id={`price-${row.key}-period`} label="Period">
                  <SearchableSelect
                    id={`price-${row.key}-period`}
                    options={PERIOD_OPTIONS}
                    value={row.period}
                    disabled={readOnly}
                    onValueChange={(value) => set({ prices: draft.prices.map((item) => (item.key === row.key ? { ...item, period: (value || "MONTHLY") as SubscriptionPeriod } : item)) })}
                  />
                </Field>
                <Field id={`price-${row.key}-amount`} label={draft.unitLabel.trim() ? `Price per ${draft.unitLabel.trim()}` : "Price"}>
                  <Input
                    id={`price-${row.key}-amount`}
                    inputMode="decimal"
                    placeholder="30.00"
                    value={row.amount}
                    disabled={readOnly}
                    onChange={(event) => set({ prices: draft.prices.map((item) => (item.key === row.key ? { ...item, amount: event.target.value } : item)) })}
                  />
                </Field>
                <Field id={`price-${row.key}-founding`} label="Founding price" optional>
                  <Input
                    id={`price-${row.key}-founding`}
                    inputMode="decimal"
                    value={row.founding}
                    disabled={readOnly}
                    onChange={(event) => set({ prices: draft.prices.map((item) => (item.key === row.key ? { ...item, founding: event.target.value } : item)) })}
                  />
                </Field>
                {!readOnly && draft.prices.length > 1 && (
                  <Button variant="ghost" onClick={() => set({ prices: draft.prices.filter((item) => item.key !== row.key) })}>
                    <Trash2 className="size-4" aria-hidden="true" />
                    Remove<span className="sr-only"> price {index + 1} ({row.currency || "no currency"}, {periodWithLength(row.period)})</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <Button variant="secondary" className="mt-3" onClick={() => set({ prices: [...draft.prices, newPrice(draft.prices.at(-1)?.currency ?? "USD")] })}>
              <Plus className="size-4" aria-hidden="true" />
              Add a price
            </Button>
          )}
          <GroupError id="plan-prices" error={errors.prices} />
        </fieldset>

        {failure && <Alert title={failure.text} traceId={failure.traceId} />}

        {!readOnly && (
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
              {busy ? "Saving…" : plan ? "Save changes" : "Create the plan"}
            </Button>
            <ButtonLink href={PATH} variant="ghost">
              Cancel
            </ButtonLink>
            {plan && (
              <Button variant="danger" className="sm:ml-auto" onClick={() => setRetiring(true)}>
                Retire the plan
              </Button>
            )}
          </div>
        )}
      </form>

      <ConfirmDialog
        open={retiring}
        title="Retire this plan?"
        confirmLabel="Yes, retire it"
        busyLabel="Retiring…"
        cancelLabel="Keep it"
        busy={retireBusy}
        error={retireError}
        onCancel={() => setRetiring(false)}
        onConfirm={() => void retire()}
      >
        <p>
          It will no longer be offered, requested or renewed. Subscriptions already taken run to their end. Plans are never
          deleted, and a retired plan cannot be offered again.
        </p>
      </ConfirmDialog>
    </>
  );
}

function Editor({ planId, roleLabels, currencies, user }: Props & { user: User }) {
  const load = useCallback(async (): Promise<ApiResult<Loaded>> => {
    const [list, one] = await Promise.all([adminListPlans(), planId ? adminGetPlan(planId) : Promise.resolve(null)]);
    if (!list.ok) return list;
    if (one && !one.ok) return one;
    return {
      ok: true,
      status: 200,
      data: { featureCodes: list.data.feature_codes, roles: list.data.professional_roles, plan: one ? one.data.plan : null },
    };
  }, [planId]);
  const { state, reload, replace } = useApi(load);
  const manages = hasPlatformRole(user, PLAN_MANAGE_ROLES);

  if (state.status === "loading") return <LoadingBlock label="Loading the plan" rows={3} />;
  if (state.status === "error") {
    if (state.failure.status === 404) {
      return (
        <div className="rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h1 className="text-2xl">We could not find that plan</h1>
          <ButtonLink href={PATH} variant="secondary" className="mt-6">
            Back to the plans
          </ButtonLink>
        </div>
      );
    }
    return <LoadError failure={state.failure} onRetry={reload} />;
  }
  const loaded = state.data;
  return (
    <Form
      key={loaded.plan?.id ?? "new"}
      loaded={loaded}
      roleLabels={roleLabels}
      currencies={currencies}
      manages={manages}
      onSaved={(plan) => replace({ ...loaded, plan })}
    />
  );
}

/** `/admin/subscription-plans/new` and `/admin/subscription-plans/<id>`. SUPER_ADMIN, FINANCE_ADMIN and PLATFORM_ADMIN change plans. */
export function PlanEditor(props: Props) {
  return (
    <RoleGate roles={props.planId ? SUBSCRIPTION_READ_ROLES : PLAN_MANAGE_ROLES} what={props.planId ? "the subscription plans" : "new plans"}>
      {(user) => <Editor {...props} user={user} />}
    </RoleGate>
  );
}
