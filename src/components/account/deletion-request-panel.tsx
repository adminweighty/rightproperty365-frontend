"use client";

import { useState } from "react";
import { DeletionStatusCard } from "@/components/account/deletion-status";
import { LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, fieldDescribedBy, Textarea } from "@/components/ui/field";
import { getOwnDeletionRequest, requestDeletion, withdrawDeletionRequest } from "@/lib/api/deletion-requests";
import { isOpenDeletion } from "@/lib/deletion-requests";
import { actionMessage } from "@/lib/subscriptions";

const NOTE_MAX = 1000;

/**
 * For someone who cannot delete the account themselves (no password on it, or
 * the only principal of an organisation with members): ask us to (API 0.73.0).
 * Shows the request in progress, with a way to withdraw it.
 */
export function DeletionRequestPanel() {
  const { state, reload, replace } = useApi(getOwnDeletionRequest);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  if (state.status === "loading") return <LoadingBlock label="Loading your deletion request" rows={1} />;
  if (state.status === "error") return <LoadError failure={state.failure} onRetry={reload} />;
  const { request, retained } = state.data;
  const open = request && isOpenDeletion(request.status);

  async function ask() {
    setBusy(true);
    setError(undefined);
    const answer = await requestDeletion(note.trim());
    setBusy(false);
    if (answer.ok) {
      setNote("");
      replace({ request: answer.data.request, retained });
      return;
    }
    if (answer.failure.code === "DELETION_REQUEST_OPEN") return reload();
    setError(answer.failure.fields?.note ? `Note ${answer.failure.fields.note}.` : actionMessage(answer.failure));
  }

  async function withdraw() {
    setBusy(true);
    setError(undefined);
    const answer = await withdrawDeletionRequest();
    setBusy(false);
    if (answer.ok) return replace({ request: answer.data.request, retained });
    if (answer.failure.code === "DELETION_REQUEST_STATE_CONFLICT") return reload();
    setError(actionMessage(answer.failure));
  }

  return (
    <Card className="mt-6">
      <h2 className="text-2xl">{open ? "Your deletion request" : "Cannot delete it yourself?"}</h2>
      {error && <Alert title={error} className="mt-4" />}
      {request && (
        <div className="mt-4">
          <DeletionStatusCard request={request} />
        </div>
      )}
      {open ? (
        <div className="mt-5">
          <p className="text-sm text-muted">
            We emailed you this reference. It shows the status at any time, without signing in, at /account-deletion.
          </p>
          <Button variant="secondary" className="mt-3" disabled={busy} onClick={() => void withdraw()}>
            {busy ? "Withdrawing…" : "Withdraw the request"}
          </Button>
        </div>
      ) : (
        <div className={request ? "mt-6 border-t border-line pt-5" : "mt-2"}>
          <p className="leading-relaxed text-muted">
            If your account has no password, or the form above will not let you delete it, ask us. Our team confirms the request is
            yours, then deletes the account. We email you a reference so you can follow it.
          </p>
          <Field id="deletion-note" label="Anything we should know" optional className="mt-4 max-w-xl">
            <Textarea
              id="deletion-note"
              rows={3}
              maxLength={NOTE_MAX}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              aria-describedby={fieldDescribedBy("deletion-note", {})}
            />
          </Field>
          <Button variant="danger" className="mt-4" disabled={busy} onClick={() => void ask()}>
            {busy ? "Sending…" : "Ask us to delete my account"}
          </Button>
        </div>
      )}
    </Card>
  );
}
