import { Badge } from "@/components/ui/badge";
import { formatWhen } from "@/components/portal/portal-ui";
import type { DeletionRequestStatus } from "@/lib/api/deletion-requests";
import { DELETION_STATUS, deletionSteps } from "@/lib/deletion-requests";

/** What stays after an account is deleted (the API's statement). */
export function RetainedList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <h2 className="font-sans text-lg font-semibold tracking-normal">What we keep after deletion</h2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-ink">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </>
  );
}

/** One deletion request: its reference, where it stands, and the reason when it was not carried out. */
export function DeletionStatusCard({ request }: { request: DeletionRequestStatus }) {
  const shown = DELETION_STATUS[request.status] ?? { label: request.status, tone: "neutral" as const, meaning: "" };
  const steps = deletionSteps(request.status);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={shown.tone}>{shown.label}</Badge>
        <span className="font-mono text-sm text-muted">{request.reference}</span>
      </div>
      <p className="mt-3 leading-relaxed text-ink">{shown.meaning}</p>
      {request.rejection_reason && (
        <p className="mt-3 leading-relaxed text-ink">
          <span className="font-semibold">Reason: </span>
          <span className="whitespace-pre-line">{request.rejection_reason}</span>
        </p>
      )}
      {steps.length > 0 && (
        <ol className="mt-4 grid gap-2 sm:grid-cols-4" aria-label="Progress of the request">
          {steps.map((step) => (
            <li
              key={step.label}
              aria-current={step.state === "current" ? "step" : undefined}
              className={
                step.state === "todo"
                  ? "rounded-md border border-dashed border-line px-3 py-2 text-sm text-muted"
                  : step.state === "current"
                    ? "rounded-md border border-primary bg-primary-soft px-3 py-2 text-sm font-semibold text-primary-ink"
                    : "rounded-md border border-line bg-sunken px-3 py-2 text-sm text-ink"
              }
            >
              {step.label}
              <span className="sr-only">{step.state === "done" ? " (done)" : step.state === "current" ? " (now)" : " (to come)"}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 text-sm text-muted">
        Requested {formatWhen(request.requested_at)}
        {request.closed_at && ` · closed ${formatWhen(request.closed_at)}`}
      </p>
    </div>
  );
}
