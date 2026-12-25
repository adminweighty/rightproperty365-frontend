"use client";

import { RefreshCw } from "lucide-react";
import { RoleGate } from "@/components/admin/admin-gate";
import { BackLink, formatWhen, LoadError, LoadingBlock, StatTile } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getNotificationHealth } from "@/lib/api/admin";
import { NOTIFICATION_HEALTH_ROLES } from "@/lib/api/auth";
import { ageText, deliveryRows, healthVerdict, type NotificationHealth } from "@/lib/notification-health";

const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide whitespace-nowrap text-muted";
const td = "px-3 py-2 align-top text-sm text-ink";

function Report({ health }: { health: NotificationHealth }) {
  const verdict = healthVerdict(health);
  const rows = deliveryRows(health);
  return (
    <div className="space-y-10">
      <Alert tone={verdict.tone} title={verdict.title}>
        {verdict.detail}
      </Alert>

      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Badge tone={health.push.enabled ? "success" : "neutral"}>{health.push.enabled ? "Phone notifications are on" : "Phone notifications are off"}</Badge>
        <span>
          {health.push.enabled
            ? `Sent through ${health.push.provider}.`
            : "No push provider is set on this server, so people only see notifications inside the app and by email."}
        </span>
      </p>

      <section aria-labelledby="nh-figures">
        <h2 id="nh-figures" className="text-2xl">
          At a glance
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <li><StatTile label="Notifications in the last 24 hours" value={health.notificationsLast24h} /></li>
          <li><StatTile label="Unread, everybody" value={health.unreadTotal} /></li>
          <li><StatTile label="Given up on" value={health.deadLetterBacklog} emphasis={health.deadLetterBacklog > 0} /></li>
          <li><StatTile label="Waiting to be tried" value={(health.deliveries.PUSH?.PENDING ?? 0) + (health.deliveries.EMAIL?.PENDING ?? 0)} /></li>
        </ul>
        {health.oldestUnattemptedAt && (
          <p className="mt-2 text-sm text-muted">
            The oldest one not tried yet has waited{" "}
            {health.oldestUnattemptedAgeSeconds === null ? "" : `${ageText(health.oldestUnattemptedAgeSeconds)}, `}since{" "}
            {formatWhen(health.oldestUnattemptedAt)}.
          </p>
        )}
      </section>

      <section aria-labelledby="nh-deliveries">
        <h2 id="nh-deliveries" className="text-2xl">
          Deliveries by result
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Each notification is delivered once per device. A failed delivery is tried again; after several failures it is given up on.
        </p>
        {rows.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-center text-muted">Nothing has been delivered yet.</p>
        ) : (
          <div role="region" aria-label="Deliveries by result" tabIndex={0} className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full min-w-[24rem] border-collapse">
              <thead className="border-b border-line">
                <tr>
                  <th scope="col" className={th}>Sent by</th>
                  <th scope="col" className={th}>Result</th>
                  <th scope="col" className={`${th} text-right`}>Deliveries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={`${row.channel}.${row.status}`}>
                    <td className={td}>{row.channelLabel}</td>
                    <td className={td}>{row.problem ? <span className="font-medium text-danger">{row.statusLabel}</span> : row.statusLabel}</td>
                    <td className={`${td} text-right tabular-nums`}>{row.count.toLocaleString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function NotificationHealthPage() {
  const { state, reload } = useApi(getNotificationHealth);
  const data = state.status === "ready" ? state.data : state.status === "loading" ? state.previous : undefined;
  return (
    <>
      <BackLink href="/admin">Administration</BackLink>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">Notification delivery</h1>
        <Button variant="secondary" onClick={reload} disabled={state.status === "loading"} aria-busy={state.status === "loading" || undefined}>
          <RefreshCw className="size-4" aria-hidden="true" />
          {state.status === "loading" && data ? "Checking…" : "Check again"}
        </Button>
      </div>
      <p className="mt-2 max-w-3xl text-muted">
        Whether the notifications people get on their phones and in the app are going out, and whether any are stuck. No names or
        message text are shown here.
      </p>
      <p role="status" className="mt-1 text-sm text-subtle">
        {data?.generatedAt ? `Figures as of ${formatWhen(data.generatedAt)}.` : ""}
      </p>
      <div className="mt-8">
        {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
        {state.status === "loading" && !data && <LoadingBlock label="Loading the delivery figures" rows={3} />}
        {data && state.status !== "error" && <Report health={data} />}
      </div>
    </>
  );
}

/** `/admin/notification-health` (SUPER_ADMIN, PLATFORM_ADMIN, SUPPORT). */
export function NotificationHealthScreen() {
  return (
    <RoleGate roles={NOTIFICATION_HEALTH_ROLES} what="notification delivery">
      {() => <NotificationHealthPage />}
    </RoleGate>
  );
}
