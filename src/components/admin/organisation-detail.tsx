"use client";

import Link from "next/link";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { RoleGate } from "@/components/admin/admin-gate";
import { BackLink, formatWhen, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, fieldDescribedBy, Textarea } from "@/components/ui/field";
import {
  adminGetOrganisation,
  adminReinstateOrganisation,
  adminSuspendOrganisation,
  ORGANISATION_STATUS,
} from "@/lib/api/admin-organisations";
import { hasPlatformRole, PACKAGE_ROLES, titleFromCode, USER_MANAGE_ROLES, USER_READ_ROLES, type User } from "@/lib/api/auth";
import { ORGANISATION_REASON_MAX, suspensionEffect, suspensionReasonProblem } from "@/lib/organisation-admin";
import { actionMessage } from "@/lib/subscriptions";

type Props = { organisationId: string; kindLabels: Record<string, string> };
type Action = "suspend" | "reinstate";
type Notice = { tone: "success" | "warning"; title: string };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <Card>
        <h2 id={id} className="text-2xl">
          {title}
        </h2>
        <div className="mt-4">{children}</div>
      </Card>
    </section>
  );
}

function Detail({ me, organisationId, kindLabels }: Props & { me: User }) {
  const load = useCallback(() => adminGetOrganisation(organisationId), [organisationId]);
  const { state, reload, replace } = useApi(load);
  const [action, setAction] = useState<Action | null>(null);
  const [text, setText] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | undefined>();
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  if (state.status === "loading") return <LoadingBlock label="Loading the organisation" rows={3} />;
  if (state.status === "error") {
    if (state.failure.status === 404) {
      return (
        <div className="rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h1 className="text-2xl">We could not find that organisation</h1>
          <ButtonLink href="/admin/organisations" variant="secondary" className="mt-6">
            Back to organisations
          </ButtonLink>
        </div>
      );
    }
    return <LoadError failure={state.failure} onRetry={reload} />;
  }

  const { organisation } = state.data;
  const status = ORGANISATION_STATUS[organisation.status] ?? { label: titleFromCode(organisation.status), tone: "neutral" as const };
  const canManage = hasPlatformRole(me, USER_MANAGE_ROLES);

  function show(next: Notice) {
    setNotice(next);
    requestAnimationFrame(() => noticeRef.current?.focus());
  }

  function open(next: Action) {
    setAction(next);
    setText("");
    setFieldError(undefined);
    setDialogError(undefined);
  }

  async function confirm() {
    if (!action) return;
    const problem =
      action === "suspend"
        ? suspensionReasonProblem(text)
        : Array.from(text.trim()).length > ORGANISATION_REASON_MAX
          ? `Use ${ORGANISATION_REASON_MAX} characters or fewer.`
          : undefined;
    setFieldError(problem);
    setDialogError(undefined);
    if (problem) {
      document.getElementById("organisation-action-text")?.focus();
      return;
    }
    setBusy(true);
    const result =
      action === "suspend"
        ? await adminSuspendOrganisation(organisation.id, text.trim())
        : await adminReinstateOrganisation(organisation.id, text.trim());
    setBusy(false);
    if (result.ok) {
      setAction(null);
      replace(result.data);
      show({
        tone: "success",
        title:
          action === "suspend"
            ? "The organisation is suspended. Its listings and directory profiles have left public view."
            : "The organisation is active again. Its listings and directory profiles are public again.",
      });
      return;
    }
    const { failure } = result;
    if (failure.code === "ORGANISATION_STATE_CONFLICT" || failure.code === "ORGANISATION_NOT_FOUND") {
      setAction(null);
      show({ tone: "warning", title: actionMessage(failure) });
      reload();
      return;
    }
    const field = failure.fields?.reason ?? failure.fields?.note;
    if (field) {
      setFieldError(`${action === "suspend" ? "Reason" : "Note"} ${field}.`);
      return;
    }
    setDialogError(actionMessage(failure));
  }

  return (
    <>
      <BackLink href="/admin/organisations">Organisations</BackLink>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge tone={status.tone}>{status.label}</Badge>
        <Badge tone="primary">{kindLabels[organisation.kind] ?? titleFromCode(organisation.kind)}</Badge>
      </div>
      <h1 className="mt-2 break-words text-3xl md:text-4xl">{organisation.name}</h1>

      <div ref={noticeRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {notice && <Alert tone={notice.tone} title={notice.title} className="mt-6" />}
      </div>

      <div className="mt-8 space-y-6">
        <Section id="organisation-details" title="Details">
          <dl className="divide-y divide-line">
            <Row label="Country">{organisation.market_code || "None"}</Row>
            <Row label="Created">{formatWhen(organisation.created_at)}</Row>
            <Row label="Members">{organisation.members}</Row>
            <Row label="Published listings">
              {organisation.live_listings}
              {organisation.status !== "ACTIVE" && organisation.live_listings > 0 && (
                <span className="text-muted"> (not public while the organisation is {status.label.toLowerCase()})</span>
              )}
            </Row>
            <Row label="Public directory profiles">{organisation.public_profiles}</Row>
            {organisation.suspension && (
              <>
                <Row label="Suspended">
                  {formatWhen(organisation.suspension.at)}
                  {organisation.suspension.by && ` by ${organisation.suspension.by}`}
                </Row>
                <Row label="Reason for suspension">
                  <span className="whitespace-pre-line">{organisation.suspension.reason}</span>
                </Row>
              </>
            )}
          </dl>
          {hasPlatformRole(me, PACKAGE_ROLES) && (
            <p className="mt-4 text-sm">
              <Link href={`/admin/packages/organisations/${organisation.id}`} className="font-medium text-primary-ink hover:underline">
                Listing package of this organisation
              </Link>
            </p>
          )}
        </Section>

        {canManage && organisation.status !== "CLOSED" && (
          <Section id="organisation-actions" title="Actions">
            <p className="text-sm text-muted">
              Nothing is deleted and nobody is signed out. The organisation is not emailed: tell its owner yourself. Every action is
              kept in the audit log.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {organisation.status === "ACTIVE" && (
                <Button variant="danger" onClick={() => open("suspend")}>
                  Suspend the organisation
                </Button>
              )}
              {organisation.status === "SUSPENDED" && <Button onClick={() => open("reinstate")}>Reinstate the organisation</Button>}
            </div>
          </Section>
        )}
      </div>

      <ConfirmDialog
        open={action !== null}
        title={action === "suspend" ? "Suspend this organisation?" : "Reinstate this organisation?"}
        confirmLabel={action === "suspend" ? "Suspend the organisation" : "Reinstate the organisation"}
        busyLabel={action === "suspend" ? "Suspending…" : "Reinstating…"}
        tone={action === "suspend" ? "danger" : "primary"}
        busy={busy}
        error={dialogError}
        onCancel={() => setAction(null)}
        onConfirm={() => void confirm()}
      >
        <p>
          {action === "suspend"
            ? suspensionEffect(organisation)
            : "Its published listings and the directory profiles that the suspension hid become public again."}
        </p>
        <Field
          id="organisation-action-text"
          label={action === "suspend" ? "Reason" : "Note"}
          optional={action === "reinstate"}
          hint="Kept in the audit log."
          error={fieldError}
          className="mt-4 text-left"
        >
          <Textarea
            id="organisation-action-text"
            rows={4}
            maxLength={ORGANISATION_REASON_MAX}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (fieldError) setFieldError(undefined);
            }}
            aria-invalid={Boolean(fieldError)}
            aria-required={action === "suspend" || undefined}
            aria-describedby={fieldDescribedBy("organisation-action-text", { hint: "x", error: fieldError })}
          />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/** `/admin/organisations/<id>` (read: SUPER_ADMIN, PLATFORM_ADMIN, SUPPORT; actions: SUPER_ADMIN, PLATFORM_ADMIN). */
export function OrganisationDetail(props: Props) {
  return (
    <RoleGate roles={USER_READ_ROLES} what="the organisations">
      {(me) => <Detail me={me} {...props} />}
    </RoleGate>
  );
}
