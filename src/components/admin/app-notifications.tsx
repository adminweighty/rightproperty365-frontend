"use client";

import { BellRing, Send } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { RoleGate } from "@/components/admin/admin-gate";
import { BackLink, formatWhen, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { BROADCAST_ROLES } from "@/lib/api/auth";
import { adminListBroadcasts, adminSendBroadcast, BROADCAST_LINKS, broadcastLinkProblem, type Broadcast, type BroadcastPage } from "@/lib/api/broadcasts";

const CUSTOM = "custom";
const selectClass =
  "min-h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** The notification as a phone shows it, so the words are checked before they are sent. */
function PhonePreview({ title, body }: { title: string; body: string }) {
  return (
    <div aria-label="How it will look on a phone" role="img" className="rounded-xl border border-line bg-sunken p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Preview</p>
      <div className="mt-3 flex items-start gap-3 rounded-lg bg-surface p-3 shadow-sm">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary">
          <BellRing className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs text-muted">RightProperty365 · now</span>
          <span className="block break-words font-semibold text-ink">{title.trim() || "Your title"}</span>
          <span className="block break-words text-sm text-muted">{body.trim() || "Your message"}</span>
        </span>
      </div>
    </div>
  );
}

function Compose({ limits, pushEnabled, onSent }: { limits: BroadcastPage["limits"]; pushEnabled: boolean; onSent: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [choice, setChoice] = useState(BROADCAST_LINKS[0].value);
  const [custom, setCustom] = useState("/");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; body?: string; link?: string }>({});
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string; traceId?: string } | null>(null);
  const link = choice === CUSTOM ? custom.trim() : choice;

  function check() {
    const problems: typeof errors = {};
    if (!title.trim()) problems.title = "Write a title.";
    else if (title.trim().length > limits.title) problems.title = `Keep the title to ${limits.title} characters.`;
    if (!body.trim()) problems.body = "Write a message.";
    else if (body.trim().length > limits.body) problems.body = `Keep the message to ${limits.body} characters.`;
    else if (/[\r\n]/.test(body.trim())) problems.body = "The message is one paragraph: remove the line breaks.";
    const linkProblem = broadcastLinkProblem(link, limits.link);
    if (linkProblem) problems.link = linkProblem;
    setErrors(problems);
    return !problems.title && !problems.body && !problems.link;
  }

  function review(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (check()) setConfirming(true);
  }

  async function send() {
    if (!check()) return setConfirming(false);
    setBusy(true);
    const result = await adminSendBroadcast({ title: title.trim(), body: body.trim(), link });
    setBusy(false);
    setConfirming(false);
    if (!result.ok) {
      const fields = result.failure.fields ?? {};
      if (fields.title || fields.body || fields.link) setErrors({ title: fields.title, body: fields.body, link: fields.link });
      else setMessage({ tone: "danger", text: result.failure.message, traceId: result.failure.traceId });
      return;
    }
    setTitle("");
    setBody("");
    setMessage({ tone: "success", text: "Sent. It reaches phones within a few seconds." });
    onSent();
  }

  return (
    <Card>
      <h2 className="text-2xl">Write a notification</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        It goes to everybody who is signed in on the mobile app: into their notifications, and as a pop-up on their phone
        unless they switched announcements off. It cannot be changed or recalled once sent.
      </p>
      {!pushEnabled && (
        <Alert tone="warning" title="Push is not set up on this server." className="mt-4">
          A notification sent now appears in people&apos;s notifications list, but does not pop up on their phones.
        </Alert>
      )}
      <form onSubmit={review} noValidate className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-4">
          <Field id="broadcast-title" label="Title" hint={`${title.trim().length} of ${limits.title} characters`} error={errors.title}>
            <Input id="broadcast-title" value={title} maxLength={limits.title} disabled={busy} onChange={(event) => setTitle(event.target.value)} aria-invalid={Boolean(errors.title)} />
          </Field>
          <Field id="broadcast-body" label="Message" hint={`${body.trim().length} of ${limits.body} characters. One short paragraph.`} error={errors.body}>
            <Textarea id="broadcast-body" rows={3} value={body} maxLength={limits.body} disabled={busy} onChange={(event) => setBody(event.target.value)} aria-invalid={Boolean(errors.body)} />
          </Field>
          <Field id="broadcast-link" label="A tap opens" error={choice === CUSTOM ? undefined : errors.link}>
            <select id="broadcast-link" className={selectClass} value={choice} disabled={busy} onChange={(event) => setChoice(event.target.value)}>
              {BROADCAST_LINKS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              <option value={CUSTOM}>Another page…</option>
            </select>
          </Field>
          {choice === CUSTOM && (
            <Field id="broadcast-custom-link" label="Page address" hint="The part after the site name, for example /listings/sunny-cottage." error={errors.link}>
              <Input id="broadcast-custom-link" value={custom} maxLength={limits.link} disabled={busy} onChange={(event) => setCustom(event.target.value)} aria-invalid={Boolean(errors.link)} />
            </Field>
          )}
          {message && <Alert tone={message.tone} title={message.text} traceId={message.traceId} />}
          {confirming ? (
            <div role="alertdialog" aria-labelledby="broadcast-confirm" className="rounded-lg border border-line-strong bg-soft p-4">
              <p id="broadcast-confirm" className="font-semibold text-ink">
                Send this to everybody on the app?
              </p>
              <p className="mt-1 text-sm text-muted">It cannot be changed or recalled.</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button type="button" onClick={send} disabled={busy} aria-busy={busy || undefined}>
                  <Send className="size-4" aria-hidden="true" />
                  {busy ? "Sending…" : "Yes, send it"}
                </Button>
                <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>
                  Keep editing
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <Button type="submit">Review and send</Button>
            </div>
          )}
        </div>
        <PhonePreview title={title} body={body} />
      </form>
    </Card>
  );
}

function Sent({ items }: { items: Broadcast[] }) {
  if (items.length === 0) {
    return <p className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-center text-muted">Nothing has been sent yet.</p>;
  }
  return (
    <ul className="mt-4 grid gap-3">
      {items.map((item) => (
        <li key={item.id} className="rounded-lg border border-line bg-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="min-w-0 break-words font-semibold text-ink">{item.title}</p>
            <Badge tone={item.status === "SENT" ? "success" : "info"}>{item.status === "SENT" ? "Sent" : "Sending"}</Badge>
          </div>
          <p className="mt-1 break-words text-sm text-ink">{item.body}</p>
          <p className="mt-2 text-sm text-muted">
            <time dateTime={item.created_at}>{formatWhen(item.created_at)}</time>
            {item.created_by_name && <> · by {item.created_by_name}</>}
            {item.status === "SENT" && (
              <>
                {" "}
                · {item.recipients} {item.recipients === 1 ? "person" : "people"}
              </>
            )}{" "}
            · opens <span className="break-all font-mono text-xs">{item.link}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function Page() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => adminListBroadcasts(page), [page]);
  const { state, reload } = useApi(load);
  const data = state.status === "ready" ? state.data : state.status === "loading" ? state.previous : undefined;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  // The API sends within a few seconds: look again shortly after a send, so "Sending" becomes "Sent".
  const afterSend = () => {
    setPage(1);
    reload();
    window.setTimeout(reload, 8000);
  };

  return (
    <>
      <BackLink href="/admin">Administration</BackLink>
      <h1 className="mt-4 text-3xl md:text-4xl">App notifications</h1>
      <p className="mt-2 max-w-3xl leading-relaxed text-muted">
        Send a notification to everybody who uses the mobile app. People are also told, without anything written here, when
        a new property is approved.
      </p>
      {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
      {!data && state.status === "loading" && <LoadingBlock label="Loading the notifications" rows={3} />}
      {data && (
        <>
          <div className="mt-8">
            <Compose limits={data.limits} pushEnabled={data.push_enabled} onSent={afterSend} />
          </div>
          <section aria-labelledby="sent-notifications" className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="sent-notifications" className="text-2xl">
                Sent
              </h2>
              <p className="text-sm text-muted">
                {data.total} in all. &quot;People&quot; is how many received it, not how many opened it.
              </p>
            </div>
            <Sent items={data.items} />
            {pages > 1 && (
              <nav aria-label="Pages of sent notifications" className="mt-4 flex items-center gap-3">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  Newer
                </Button>
                <span className="text-sm text-muted">
                  Page {page} of {pages}
                </span>
                <Button variant="secondary" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>
                  Older
                </Button>
              </nav>
            )}
          </section>
        </>
      )}
    </>
  );
}

export function AppNotifications() {
  return (
    <RoleGate roles={BROADCAST_ROLES} what="app notifications">
      {() => <Page />}
    </RoleGate>
  );
}
