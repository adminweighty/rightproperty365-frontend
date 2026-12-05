"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { BackLink, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input, Textarea, fieldDescribedBy } from "@/components/ui/field";
import { SearchableMultiSelect } from "@/components/ui/searchable-multi-select";
import { SearchableSelect, type SelectItem } from "@/components/ui/searchable-select";
import {
  getMyTradesmanListing,
  leaveTradesmen,
  saveMyTradesmanListing,
  type MyTradesmanListing,
  type TradesmanBusiness,
} from "@/lib/api/tradesmen";
import { selectionProblem } from "@/lib/multi-select";
import {
  TRADESMEN_PATH,
  businessFieldErrors,
  businessProblems,
  ineligibleMessage,
  sentence,
  type BusinessErrors,
  type BusinessInput,
  type ServiceCategory,
} from "@/lib/tradesmen";

export type TradesmanFormData = {
  categories: ServiceCategory[];
  countries: { code: string; name: string }[];
  /** Every city of the reference data with the country it is in. */
  cities: { code: string; label: string; country: string }[];
};

type Message = { tone: "success" | "danger"; title: string; text?: string; traceId?: string };

const emptyBusiness: BusinessInput = { name: "", description: "", country: "", city: "", city_name: "", region_name: "" };

/**
 * `/account/tradesman-listing` (API 0.68.0): "List My Services in the
 * Tradesmen Directory". Opting in is choosing at least one service; the
 * listing uses the public profile the account already has, and only an
 * account with none is asked for a business name, description and location.
 * Opting out is one button and keeps the selection.
 */
function ListingForm({ data, listing, onSaved }: { data: TradesmanFormData; listing: MyTradesmanListing; onSaved: (next: MyTradesmanListing) => void }) {
  const active = useMemo(() => listing.services.filter((service) => service.active).map((service) => service.code), [listing.services]);
  const withdrawn = listing.services.filter((service) => !service.active);
  const [services, setServices] = useState<string[]>(active);
  const [business, setBusiness] = useState<BusinessInput>(emptyBusiness);
  const [serviceError, setServiceError] = useState<string>();
  const [errors, setErrors] = useState<BusinessErrors>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string>();

  const options: SelectItem[] = useMemo(
    () => data.categories.map((category) => ({ label: category.label, options: category.services.map(({ code, label }) => ({ value: code, label })) })),
    [data.categories],
  );
  const known = useMemo(() => data.categories.flatMap((category) => category.services.map(({ code }) => code)), [data.categories]);
  const citiesHere = useMemo(() => data.cities.filter((city) => city.country === business.country), [data.cities, business.country]);
  const hasCityList = citiesHere.length > 0;
  const max = listing.limits.services;
  const set = (patch: Partial<BusinessInput>) => setBusiness((current) => ({ ...current, ...patch }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const problem = selectionProblem(services, known, { min: 1, max }, "service");
    const found = listing.needs_business ? businessProblems(business, listing.limits, hasCityList) : {};
    setServiceError(problem ?? undefined);
    setErrors(found);
    if (problem || Object.keys(found).length > 0) return;

    const details: TradesmanBusiness | undefined = listing.needs_business
      ? {
          name: business.name.trim(),
          description: business.description.trim(),
          country: business.country,
          ...(hasCityList ? { city: business.city } : { city_name: business.city_name.trim(), region_name: business.region_name.trim() || undefined }),
        }
      : undefined;
    setBusy(true);
    const result = await saveMyTradesmanListing(services, details);
    setBusy(false);
    if (!result.ok) {
      const { fields } = result.failure;
      const fromApi = businessFieldErrors(fields);
      setErrors(fromApi);
      if (fields?.services) setServiceError(sentence(fields.services));
      if (!fields?.services && Object.keys(fromApi).length === 0) {
        setMessage({ tone: "danger", title: "Your services could not be saved", text: result.failure.message, traceId: result.failure.traceId });
      }
      return;
    }
    onSaved(result.data);
    setMessage(
      result.data.profile?.public === false
        ? { tone: "success", title: "Your services are saved", text: "They will appear in the Tradesmen directory as soon as your profile is public." }
        : { tone: "success", title: listing.listed ? "Your services are updated" : "You are now listed in the Tradesmen directory" },
    );
  }

  async function leave() {
    setLeaving(true);
    setLeaveError(undefined);
    const result = await leaveTradesmen();
    setLeaving(false);
    if (!result.ok) {
      setLeaveError(result.failure.message);
      return;
    }
    setConfirming(false);
    onSaved({ ...listing, listed: false });
    setMessage({ tone: "success", title: "You are no longer listed", text: "Your services are kept, so you can list them again whenever you like." });
  }

  const serviceHint = `Choose up to ${max}. Type to search, for example “roof” or “electric”.`;

  return (
    <>
      <div className="mt-6 rounded-lg border border-line bg-surface p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-sans text-base font-semibold tracking-normal text-ink">Your listing</h2>
          {listing.listed ? <Badge tone="success">Listed</Badge> : <Badge>Not listed</Badge>}
        </div>
        {listing.profile ? (
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {listing.listed ? "People find you as " : "Your services will be shown on your existing profile, "}
            <Link href={`/directory/${listing.profile.kind}/${listing.profile.slug}`} className="font-medium text-primary-ink underline underline-offset-2 hover:no-underline">
              {listing.profile.name}
            </Link>
            . Enquiries reach you in your request inbox; your phone number and email address are never shown.
          </p>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-muted">
            You have no public profile yet. Tell us about your business below and we will create one for it. Your phone
            number and email address are never shown; enquiries reach you in your request inbox.
          </p>
        )}
        {listing.listed && listing.profile && !listing.profile.public && (
          <Alert tone="warning" title="Your profile is not public yet" className="mt-3">
            Your services are saved. They will appear in the directory as soon as your profile is verified and active.
          </Alert>
        )}
      </div>

      {withdrawn.length > 0 && (
        <Alert tone="info" title={withdrawn.length === 1 ? "One of your services is no longer offered" : "Some of your services are no longer offered"} className="mt-4">
          {withdrawn.map((service) => service.label).join(", ")}. {withdrawn.length === 1 ? "It is" : "They are"} not shown in the directory. Choose from the current list below.
        </Alert>
      )}

      <form onSubmit={submit} noValidate className="mt-6 grid gap-6">
        {listing.needs_business && (
          <fieldset className="grid gap-4 rounded-lg border border-line p-5">
            <legend className="px-1 text-lg font-medium text-ink">Your business</legend>
            <Field id="tradesman-name" label="Business name" error={errors.name}>
              <Input
                id="tradesman-name"
                name="name"
                autoComplete="organization"
                maxLength={listing.limits.name}
                value={business.name}
                onChange={(event) => set({ name: event.target.value })}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={fieldDescribedBy("tradesman-name", { error: errors.name })}
              />
            </Field>
            <Field id="tradesman-description" label="What you do" hint="A sentence or two that people will read on your profile." error={errors.description}>
              <Textarea
                id="tradesman-description"
                name="description"
                maxLength={listing.limits.description}
                value={business.description}
                onChange={(event) => set({ description: event.target.value })}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={fieldDescribedBy("tradesman-description", { hint: "A sentence or two that people will read on your profile.", error: errors.description })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="tradesman-country" label="Country" error={errors.country}>
                <SearchableSelect
                  id="tradesman-country"
                  name="country"
                  options={[{ value: "", label: "Choose a country" }, ...data.countries.map((country) => ({ value: country.code, label: country.name }))]}
                  value={business.country}
                  onValueChange={(country) => set({ country, city: "", city_name: "", region_name: "" })}
                  aria-invalid={Boolean(errors.country)}
                  aria-describedby={fieldDescribedBy("tradesman-country", { error: errors.country })}
                />
              </Field>
              {hasCityList ? (
                <Field id="tradesman-city" label="City or town" error={errors.city}>
                  <SearchableSelect
                    id="tradesman-city"
                    name="city"
                    options={[{ value: "", label: "Choose a city or town" }, ...citiesHere.map((city) => ({ value: city.code, label: city.label }))]}
                    value={business.city}
                    onValueChange={(city) => set({ city })}
                    aria-invalid={Boolean(errors.city)}
                    aria-describedby={fieldDescribedBy("tradesman-city", { error: errors.city })}
                  />
                </Field>
              ) : (
                <Field id="tradesman-city-name" label="City or town" error={errors.city_name ?? errors.city}>
                  <Input
                    id="tradesman-city-name"
                    name="city_name"
                    autoComplete="address-level2"
                    maxLength={80}
                    disabled={!business.country}
                    value={business.city_name}
                    onChange={(event) => set({ city_name: event.target.value })}
                    aria-invalid={Boolean(errors.city_name ?? errors.city)}
                    aria-describedby={fieldDescribedBy("tradesman-city-name", { error: errors.city_name ?? errors.city })}
                  />
                </Field>
              )}
            </div>
          </fieldset>
        )}

        <Field id="tradesman-services" label="Services you offer" hint={serviceHint} error={serviceError}>
          <SearchableMultiSelect
            id="tradesman-services"
            name="services"
            options={options}
            value={services}
            onValueChange={(next) => {
              setServices(next);
              setServiceError(undefined);
            }}
            max={max}
            noun="service"
            aria-invalid={Boolean(serviceError)}
            aria-describedby={fieldDescribedBy("tradesman-services", { hint: serviceHint, error: serviceError })}
          />
        </Field>

        {message && (
          <Alert tone={message.tone} title={message.title} traceId={message.traceId}>
            {message.text}
            {message.tone === "success" && listing.listed && (
              <>
                {message.text ? " " : ""}
                <Link href={TRADESMEN_PATH} className="font-medium text-primary-ink underline underline-offset-2 hover:no-underline">
                  See the Tradesmen directory
                </Link>
              </>
            )}
          </Alert>
        )}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
            {busy ? "Saving…" : listing.listed ? "Save my services" : "List my services"}
          </Button>
          {listing.listed && (
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirming(true)}>
              Remove my listing
            </Button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirming}
        title="Remove your listing from the Tradesmen directory?"
        confirmLabel="Remove my listing"
        busyLabel="Removing…"
        busy={leaving}
        error={leaveError}
        onConfirm={leave}
        onCancel={() => {
          setConfirming(false);
          setLeaveError(undefined);
        }}
      >
        People will no longer find you there. Your profile and the services you chose are kept, and you can list them
        again at any time.
      </ConfirmDialog>
    </>
  );
}

function Listing({ data }: { data: TradesmanFormData }) {
  const load = useCallback(() => getMyTradesmanListing(), []);
  const { state, reload, replace } = useApi(load);

  return (
    <>
      <BackLink href="/account">Your account</BackLink>
      <h1 className="mt-2 text-3xl md:text-4xl">List my services in the Tradesmen directory</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Whatever your role, if you also offer a service, such as plumbing, valuations, cleaning or security, choose it
        here and people looking for it will find you in the{" "}
        <Link href={TRADESMEN_PATH} className="font-medium text-primary-ink underline underline-offset-2 hover:no-underline">
          Tradesmen directory
        </Link>
        .
      </p>

      {state.status === "loading" && (
        <div className="mt-6">
          <LoadingBlock label="Loading your listing" />
        </div>
      )}
      {state.status === "error" && (
        <div className="mt-6">
          <LoadError failure={state.failure} onRetry={reload} />
        </div>
      )}
      {state.status === "ready" &&
        (state.data.eligible ? (
          <ListingForm data={data} listing={state.data} onSaved={replace} />
        ) : (
          <Alert tone="info" title={ineligibleMessage(state.data.reason)?.title ?? "You cannot list services yet"} className="mt-6 max-w-2xl">
            {ineligibleMessage(state.data.reason)?.body ?? "Your account cannot list services in the Tradesmen directory at the moment."}
          </Alert>
        ))}
    </>
  );
}

export function TradesmanListing({ data }: { data: TradesmanFormData }) {
  return <RequireAuth>{() => <Listing data={data} />}</RequireAuth>;
}
