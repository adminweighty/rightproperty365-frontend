"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { RoleGate } from "@/components/admin/admin-gate";
import { BackLink, EmptyState, formatWhen, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, fieldDescribedBy, Textarea } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { hasPlatformRole, USER_MANAGE_ROLES, USER_READ_ROLES, type User } from "@/lib/api/auth";
import { adminListDeletionRequests, adminMoveDeletionRequest, type AdminDeletionRequest } from "@/lib/api/deletion-requests";
import { DELETION_STATUS, deletionActions, type DeletionStatus } from "@/lib/deletion-requests";
import { pageFrom } from "@/lib/request-filters";
import { actionMessage } from "@/lib/subscriptions";

const PATH = "/admin/deletion-requests";
const STATUSES = Object.keys(DELETION_STATUS) as DeletionStatus[];
type Action = "verify" | "approve" | "reject";

const words: Record<Action, { button: string; title: string; confirm: string; busy: string; body: string; done: string }> = {
  verify: {
    button: "Start checking",
    title: "Start checking this request?",
    confirm: "Start checking",
    busy: "Saving…",
    body: "Mark that you are confirming the request came from the account holder. Nothing is deleted yet.",
    done: "The request is being checked.",
  },
  approve: {
    button: "Delete the account",
    title: "Delete this account now?",
    confirm: "Delete the account",
    busy: "Deleting…",
    body: "You have confirmed the request is the account holder's. The account is deleted at once and this cannot be undone.",
    done: "The account has been deleted and the request is completed.",
  },
  reject: {
    button: "Reject",
    title: "Reject this request?",
    confirm: "Reject the request",
    busy: "Rejecting…",
    body: "The account stays as it is. The person is emailed the reason and reads it on the status page.",
    done: "The request was rejected and the person has been emailed the reason.",
  },
};

function hrefFor(status: string, page = 1) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `${PATH}?${text}` : PATH;
}

function Queue({ me }: { me: User }) {
  const params = useSearchParams();
  const status = STATUSES.find((value) => value === params.get("status")) ?? "";
  const page = pageFrom(params.get("page"));
  const load = useCallback(() => adminListDeletionRequests(status, page), [status, page]);
  const { state, reload } = useApi(load);
  const data = state.status === "ready" ? state.data : state.status === "loading" ? state.previous : undefined;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / Math.max(1, data.page_size))) : 1;
  const canManage = hasPlatformRole(me, USER_MANAGE_ROLES);

  const [target, setTarget] = useState<{ request: AdminDeletionRequest; action: Action } | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [dialogError, setDialogError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "warning"; title: string } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  function open(request: AdminDeletionRequest, action: Action) {
    setTarget({ request, action });
    setReason("");
    setReasonError(undefined);
    setDialogError(undefined);
  }

  async function confirm() {
    if (!target) return;
    const text = reason.trim();
    if (target.action === "reject" && Array.from(text).length < 3) {
      setReasonError("Write the reason (at least 3 characters).");
      document.getElementById("deletion-reject-reason")?.focus();
      return;
    }
    setBusy(true);
    setDialogError(undefined);
    const answer = await adminMoveDeletionRequest(target.request.id, target.action, text);
    setBusy(false);
    if (answer.ok) {
      setNotice({ tone: "success", title: words[target.action].done });
    } else if (answer.failure.code === "SOLE_OWNER") {
      setNotice({ tone: "warning", title: `${answer.failure.message} The request stays in "Being deleted" until then.` });
    } else if (answer.failure.code === "DELETION_REQUEST_STATE_CONFLICT" || answer.failure.code === "DELETION_REQUEST_NOT_FOUND") {
      setNotice({ tone: "warning", title: actionMessage(answer.failure) });
    } else if (answer.failure.fields?.reason) {
      return setReasonError(`Reason ${answer.failure.fields.reason}.`);
    } else {
      return setDialogError(actionMessage(answer.failure));
    }
    setTarget(null);
    reload();
    requestAnimationFrame(() => noticeRef.current?.focus());
  }

  return (
    <>
      <BackLink href="/admin">Administration</BackLink>
      <h1 className="mt-1 text-4xl">Deletion requests</h1>
      <p className="mt-2 max-w-2xl text-muted">
        People who asked us to delete their account. Confirm the request is theirs, then delete the account or reject the request
        with a reason. Accounts people deleted themselves are under Deleted.
      </p>

      <nav aria-label="Status" className="mt-6 flex flex-wrap gap-2">
        {[{ value: "", label: "Open" }, ...STATUSES.map((value) => ({ value, label: DELETION_STATUS[value].label }))].map((item) => (
          <ButtonLink
            key={item.value}
            href={hrefFor(item.value)}
            variant={item.value === status ? "primary" : "secondary"}
            aria-current={item.value === status ? "page" : undefined}
          >
            {item.label}
          </ButtonLink>
        ))}
      </nav>

      <div ref={noticeRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {notice && <Alert tone={notice.tone} title={notice.title} className="mt-6" />}
      </div>

      <div className="mt-6">
        {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
        {state.status === "loading" && !data && <LoadingBlock label="Loading the requests" rows={3} />}
        {data && (
          <p className="text-sm text-muted" role="status">
            {data.total === 1 ? "1 request" : `${data.total} requests`}
          </p>
        )}
        {data && data.items.length === 0 && (
          <div className="mt-4">
            <EmptyState title={status ? "No requests with that status" : "No open requests"} />
          </div>
        )}
        {data && data.items.length > 0 && (
          <ul className="mt-4 space-y-3" aria-busy={state.status === "loading" || undefined}>
            {data.items.map((item) => {
              const shown = DELETION_STATUS[item.status] ?? { label: item.status, tone: "neutral" as const };
              const actions = canManage ? deletionActions(item.status) : [];
              return (
                <li key={item.id}>
                  <article className="rounded-lg border border-line bg-surface p-4 shadow-xs sm:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={shown.tone}>{shown.label}</Badge>
                      <Badge tone="neutral">{item.channel === "SELF_SERVICE" ? "Deleted by the person" : "Asked us"}</Badge>
                      <span className="font-mono text-sm text-muted">{item.reference}</span>
                    </div>
                    <h2 className="mt-3 font-sans text-lg font-semibold tracking-normal">
                      <Link href={`/admin/users/${item.user_id}`} className="hover:underline">
                        {item.user_name || "Account"}
                      </Link>
                    </h2>
                    <p className="mt-1 break-all text-sm text-muted">{item.user_email}</p>
                    {item.note && <p className="mt-3 whitespace-pre-line text-ink">{item.note}</p>}
                    {item.rejection_reason && (
                      <p className="mt-3 text-ink">
                        <span className="font-semibold">Reason: </span>
                        <span className="whitespace-pre-line">{item.rejection_reason}</span>
                      </p>
                    )}
                    <p className="mt-3 text-sm text-muted">
                      Requested {formatWhen(item.requested_at)}
                      {item.closed_at && ` · closed ${formatWhen(item.closed_at)}`}
                    </p>
                    {actions.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-3">
                        {actions.map((action) => (
                          <Button
                            key={action}
                            variant={action === "approve" ? "danger" : action === "reject" ? "secondary" : "primary"}
                            onClick={() => open(item, action)}
                          >
                            {words[action].button}
                          </Button>
                        ))}
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        )}
        {data && <Pagination page={data.page} totalPages={totalPages} hrefFor={(value) => hrefFor(status, value)} label="Deletion requests" className="mt-8" />}
      </div>

      <ConfirmDialog
        open={target !== null}
        title={target ? words[target.action].title : ""}
        confirmLabel={target ? words[target.action].confirm : ""}
        busyLabel={target ? words[target.action].busy : undefined}
        tone={target?.action === "verify" ? "primary" : "danger"}
        busy={busy}
        error={dialogError}
        onCancel={() => setTarget(null)}
        onConfirm={() => void confirm()}
      >
        {target && (
          <>
            <p>
              {target.request.user_name} ({target.request.user_email}). {words[target.action].body}
            </p>
            {target.action === "reject" && (
              <Field id="deletion-reject-reason" label="Reason" hint="Emailed to the person." error={reasonError} className="mt-4 text-left">
                <Textarea
                  id="deletion-reject-reason"
                  rows={4}
                  maxLength={1000}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    if (reasonError) setReasonError(undefined);
                  }}
                  aria-invalid={Boolean(reasonError)}
                  aria-required="true"
                  aria-describedby={fieldDescribedBy("deletion-reject-reason", { hint: "x", error: reasonError })}
                />
              </Field>
            )}
          </>
        )}
      </ConfirmDialog>
    </>
  );
}

/** `/admin/deletion-requests` (read: SUPER_ADMIN, PLATFORM_ADMIN, SUPPORT; actions: SUPER_ADMIN, PLATFORM_ADMIN). */
export function DeletionRequests() {
  return (
    <RoleGate roles={USER_READ_ROLES} what="the deletion requests">
      {(me) => <Queue me={me} />}
    </RoleGate>
  );
}
