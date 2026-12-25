"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { DeletionStatusCard, RetainedList } from "@/components/account/deletion-status";
import { LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, fieldDescribedBy, Input } from "@/components/ui/field";
import { getDeletionStatus } from "@/lib/api/deletion-requests";
import { normaliseDeletionReference } from "@/lib/deletion-requests";

/** `/account-deletion`: type a reference to see where the request stands. No sign-in. */
export function DeletionLookupForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | undefined>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reference = normaliseDeletionReference(value);
    if (!reference) {
      setError("Type the reference from our email. It looks like DEL-7K2M-9QXA-41TB-HW6R.");
      document.getElementById("deletion-reference")?.focus();
      return;
    }
    router.push(`/account-deletion/${reference}`);
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 flex flex-wrap items-end gap-3">
      <Field id="deletion-reference" label="Reference" hint="From the email we sent when the request was made." error={error} className="w-full max-w-sm">
        <Input
          id="deletion-reference"
          value={value}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="characters"
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(undefined);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={fieldDescribedBy("deletion-reference", { hint: "x", error })}
        />
      </Field>
      <Button type="submit">See the status</Button>
    </form>
  );
}

/** `/account-deletion/<reference>`: the status of one request. The reference is the key; nobody is named. */
export function DeletionLookup({ reference }: { reference: string }) {
  const load = useCallback(() => getDeletionStatus(reference), [reference]);
  const { state, reload } = useApi(load);

  if (state.status === "loading") return <LoadingBlock label="Loading the request" rows={2} />;
  if (state.status === "error") {
    if (state.failure.status === 404) {
      return (
        <Card>
          <h2 className="text-2xl">We could not find a request with that reference</h2>
          <p className="mt-2 text-muted">Check it against our email and try again.</p>
          <DeletionLookupForm initial={reference} />
        </Card>
      );
    }
    return <LoadError failure={state.failure} onRetry={reload} />;
  }
  const { request } = state.data;
  return (
    <div className="space-y-6">
      <Card>
        <DeletionStatusCard request={request} />
        {request.status !== "COMPLETED" && (
          <p className="mt-4 text-sm text-muted">
            To withdraw the request or ask again, sign in and open Delete your account.{" "}
            <ButtonLink href="/account/delete" variant="secondary" className="ml-1">
              Open it
            </ButtonLink>
          </p>
        )}
      </Card>
      <Card>
        <RetainedList items={request.retained} />
      </Card>
    </div>
  );
}
