"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, fieldDescribedBy, Input, Textarea } from "@/components/ui/field";
import { getRequestViewing, proposeRequestViewing } from "@/lib/api/agent";
import { formatInZone, zonedTimeToUtc } from "@/lib/api/appointments";
import { proposalError, viewingBlockedText, viewingStatusText } from "@/lib/request-viewing";

const NOTE_MAX = 500;
const LOCATION_MAX = 200;

/**
 * The viewing of a request (FR-063): the appointment it has, or a form to
 * propose a time when it has none. The customer accepts, proposes another
 * time or declines from their own appointments.
 */
export function RequestViewing({ requestId, onProposed }: { requestId: string; onProposed: () => void }) {
  const load = useCallback(() => getRequestViewing(requestId), [requestId]);
  const { state, replace } = useApi(load);
  const [pending, setPending] = useState(false);
  const [timeError, setTimeError] = useState<string | undefined>();
  const [failure, setFailure] = useState<{ text: string; traceId?: string } | null>(null);
  const [done, setDone] = useState(false);
  const result = useRef<HTMLDivElement>(null);

  const heading = (
    <h2 id="request-viewing" className="text-xl">
      Viewing time
    </h2>
  );
  if (state.status === "error") {
    // The rest of the request page still works without this card.
    return (
      <section aria-labelledby="request-viewing">
        {heading}
        <p className="mt-2 text-sm text-muted">We could not load the viewing for this request. Reload the page to try again.</p>
      </section>
    );
  }
  const data = state.status === "ready" ? state.data : state.previous;
  if (!data) {
    return (
      <section aria-labelledby="request-viewing" aria-busy="true">
        {heading}
        <p className="mt-2 text-sm text-muted">Loading…</p>
      </section>
    );
  }
  const zoneName = data.timezone.split("/").pop()?.replace(/_/g, " ") ?? data.timezone;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const form = new FormData(event.currentTarget);
    const local = String(form.get("start") ?? "");
    const utc = zonedTimeToUtc(local, data.timezone);
    const problem = proposalError(local, utc, Date.now());
    setFailure(null);
    if (problem || !utc) {
      setTimeError(problem);
      event.currentTarget.querySelector<HTMLInputElement>("input[name=start]")?.focus();
      return;
    }
    setTimeError(undefined);
    setPending(true);
    const answer = await proposeRequestViewing(requestId, {
      start_utc: utc,
      location_note: String(form.get("location") ?? "").trim(),
      note: String(form.get("note") ?? "").trim(),
    });
    setPending(false);
    if (answer.ok) {
      replace(answer.data);
      setDone(true);
      onProposed();
    } else if (answer.failure.fields?.start_utc) {
      setTimeError(`The time ${answer.failure.fields.start_utc}.`);
    } else {
      setFailure({ text: answer.failure.message, traceId: answer.failure.traceId });
    }
    result.current?.focus();
  }

  const blocked = viewingBlockedText(data.can_propose, data.reason);
  const appointment = data.appointment;

  return (
    <section aria-labelledby="request-viewing">
      {heading}
      <div ref={result} tabIndex={-1} className="outline-none">
        {done && (
          <Alert tone="success" title="Time proposed" className="mt-3">
            The customer has been emailed and can accept it, propose another time or decline.
          </Alert>
        )}
        {failure && (
          <Alert tone="danger" title="The time was not proposed" className="mt-3" traceId={failure.traceId}>
            {failure.text}
          </Alert>
        )}
      </div>

      {appointment ? (
        <div className="mt-3 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <Badge tone={appointment.status === "CONFIRMED" ? "success" : appointment.status === "CANCELLED" ? "neutral" : "warning"}>
              {appointment.status_label}
            </Badge>
            <span className="font-mono text-xs text-subtle">{appointment.reference}</span>
          </p>
          <p className="mt-2 font-medium text-ink">
            {formatInZone(appointment.proposed_start_utc ?? appointment.start_utc, appointment.timezone)}
          </p>
          <p className="mt-1 text-muted">{viewingStatusText(appointment)}</p>
          <ButtonLink href="/agent/appointments" variant="secondary" size="sm" className="mt-3">
            Open appointments
          </ButtonLink>
        </div>
      ) : blocked ? (
        <p className="mt-2 text-sm text-muted">{blocked}</p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-2 space-y-4">
          <p className="text-sm text-muted">
            This request came without a time. Propose one: it is confirmed only when the customer accepts it.
          </p>
          <Field id="viewing-start" label={`Date and time (${zoneName} time)`} error={timeError}>
            <Input
              id="viewing-start"
              name="start"
              type="datetime-local"
              required
              aria-invalid={Boolean(timeError)}
              aria-describedby={fieldDescribedBy("viewing-start", { error: timeError })}
            />
          </Field>
          <Field id="viewing-location" label="Where to meet" optional>
            <Input id="viewing-location" name="location" maxLength={LOCATION_MAX} />
          </Field>
          <Field id="viewing-note" label="Note for the customer" optional>
            <Textarea id="viewing-note" name="note" rows={2} maxLength={NOTE_MAX} />
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? "Proposing…" : "Propose this time"}
          </Button>
        </form>
      )}
    </section>
  );
}
