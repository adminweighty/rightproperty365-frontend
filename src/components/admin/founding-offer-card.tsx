"use client";

import { useState, type FormEvent } from "react";
import { LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { adminGetFounding, adminSetFounding, type FoundingOffer } from "@/lib/api/subscriptions";

/**
 * The founding offer (API 0.63.0): whether founding prices are offered, to
 * how many subscribers, and for how long a subscriber keeps the founding
 * price. Everyone who reads the packages sees it; SUPER_ADMIN and
 * FINANCE_ADMIN change it. The API counts the places: a place is taken when a
 * founding invoice is raised, and kept once it is paid.
 */
function Form({ offer, canEdit, onSaved }: { offer: FoundingOffer; canEdit: boolean; onSaved: (next: FoundingOffer) => void }) {
  const [enabled, setEnabled] = useState(offer.enabled);
  const [places, setPlaces] = useState(String(offer.places));
  const [months, setMonths] = useState(String(offer.lock_months));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ places?: string; lock_months?: string }>({});
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string; traceId?: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const problems: typeof errors = {};
    if (!/^\d+$/.test(places.trim()) || Number(places) > 100000) problems.places = "Enter a whole number from 0 to 100,000.";
    if (!/^\d+$/.test(months.trim()) || Number(months) < 1 || Number(months) > 120) problems.lock_months = "Enter a whole number of months from 1 to 120.";
    setErrors(problems);
    if (problems.places || problems.lock_months) return;
    setBusy(true);
    const result = await adminSetFounding({ enabled, places: Number(places), lock_months: Number(months) });
    setBusy(false);
    if (!result.ok) {
      const fields = result.failure.fields ?? {};
      if (fields.places || fields.lock_months) setErrors({ places: fields.places, lock_months: fields.lock_months });
      else setMessage({ tone: "danger", text: result.failure.message, traceId: result.failure.traceId });
      return;
    }
    onSaved(result.data);
    setMessage({ tone: "success", text: "The founding offer is saved." });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 grid gap-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={enabled} disabled={!canEdit} onChange={(event) => setEnabled(event.target.checked)} />
        <span>
          <span className="font-medium text-ink">Offer founding prices</span>
          <span className="block text-sm text-muted">While this is on and places remain, a new subscriber is invoiced the founding price of the package they choose.</span>
        </span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2 sm:max-w-xl">
        <Field id="founding-places" label="Places" hint="How many subscribers get the founding price." error={errors.places}>
          <Input id="founding-places" inputMode="numeric" value={places} disabled={!canEdit} onChange={(event) => setPlaces(event.target.value)} aria-invalid={Boolean(errors.places)} />
        </Field>
        <Field id="founding-months" label="Kept for (months)" hint="From the first payment. Renewals in that time stay at the founding price." error={errors.lock_months}>
          <Input id="founding-months" inputMode="numeric" value={months} disabled={!canEdit} onChange={(event) => setMonths(event.target.value)} aria-invalid={Boolean(errors.lock_months)} />
        </Field>
      </div>
      {message && <Alert tone={message.tone} title={message.text} traceId={message.traceId} />}
      {canEdit && (
        <div>
          <Button type="submit" variant="secondary" disabled={busy} aria-busy={busy || undefined}>
            {busy ? "Saving…" : "Save the founding offer"}
          </Button>
        </div>
      )}
    </form>
  );
}

export function FoundingOfferCard({ canEdit }: { canEdit: boolean }) {
  const { state, reload, replace } = useApi(adminGetFounding);
  return (
    <section aria-labelledby="founding-offer" className="mt-8">
      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="founding-offer" className="text-2xl">
            Founding offer
          </h2>
          {state.status === "ready" && (
            <p className="text-sm text-muted">
              {state.data.taken} of {state.data.places} places taken
              {state.data.enabled ? `, ${state.data.places_left} left` : ", offer is off"}
            </p>
          )}
        </div>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          The first subscribers pay each package&apos;s founding price and keep it for a set time. Set a package&apos;s founding
          price beside its price, on the package itself.
        </p>
        {state.status === "loading" && <LoadingBlock label="Loading the founding offer" rows={1} />}
        {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
        {state.status === "ready" && <Form key={`${state.data.enabled}-${state.data.places}-${state.data.lock_months}`} offer={state.data} canEdit={canEdit} onSaved={replace} />}
      </Card>
    </section>
  );
}
