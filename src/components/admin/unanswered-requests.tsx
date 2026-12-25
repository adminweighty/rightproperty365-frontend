"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { AdminGate } from "@/components/admin/admin-gate";
import { BackLink, ChipNav, EmptyState, formatWhen, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { listUnansweredRequests } from "@/lib/api/admin";
import { titleFromCode } from "@/lib/api/auth";
import { pageFrom } from "@/lib/request-filters";
import { chaseState, heldBy, WAIT_CHOICES, waitFrom, waitingText } from "@/lib/unanswered-requests";

const PATH = "/admin/unanswered-requests";

const hrefFor = (hours: number, page = 1) => {
  const search = new URLSearchParams();
  if (hours !== WAIT_CHOICES[0].hours) search.set("wait", String(hours));
  if (page > 1) search.set("page", String(page));
  const text = search.toString();
  return text ? `${PATH}?${text}` : PATH;
};

function List() {
  const params = useSearchParams();
  const hours = waitFrom(params.get("wait"));
  const page = pageFrom(params.get("page"));
  const load = useCallback(() => listUnansweredRequests(hours, page), [hours, page]);
  const { state: loaded, reload } = useApi(load);

  return (
    <>
      <BackLink href="/admin">Administration</BackLink>
      <h1 className="mt-1 text-4xl">Requests nobody has answered</h1>
      <p className="mt-2 max-w-3xl text-muted">
        Customer requests that reached an agent, an owner or an organisation, and have had no reply. The person holding a request
        is reminded by email after a day, and the organisation’s owners are told after three days. The longest waiting are first.
        The customer’s message and contact details are not shown here.
      </p>

      <div className="mt-6">
        <ChipNav
          label="Requests by how long they have waited"
          items={WAIT_CHOICES.map((choice) => ({
            key: String(choice.hours),
            href: hrefFor(choice.hours),
            label: choice.label,
            current: choice.hours === hours,
          }))}
        />
      </div>

      <p role="status" className="mt-4 text-sm text-muted">
        {loaded.status === "ready" &&
          `${loaded.data.total === 1 ? "1 request" : `${loaded.data.total} requests`}${
            loaded.data.total_pages > 1 ? `, page ${loaded.data.page} of ${loaded.data.total_pages}` : ""
          }`}
      </p>

      <div className="mt-4">
        {loaded.status === "loading" && <LoadingBlock label="Loading requests" />}
        {loaded.status === "error" && <LoadError failure={loaded.failure} onRetry={reload} />}
        {loaded.status === "ready" &&
          loaded.data.items.length === 0 &&
          (loaded.data.total > 0 ? (
            <EmptyState
              title={`There is no page ${page} of these requests`}
              action={
                <ButtonLink href={hrefFor(hours)} variant="secondary">
                  Go to page 1
                </ButtonLink>
              }
            />
          ) : (
            <EmptyState title="Every request has been answered">Nothing has waited this long.</EmptyState>
          ))}
        {loaded.status === "ready" && loaded.data.items.length > 0 && (
          <>
            <ul className="space-y-4">
              {loaded.data.items.map((item) => {
                const chase = chaseState(item);
                return (
                  <li key={item.request_id}>
                    <Card>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={chase.tone}>{chase.label}</Badge>
                        <Badge>{titleFromCode(item.request_type)}</Badge>
                        <span className="font-mono text-xs text-subtle">{item.reference}</span>
                        <span className="ml-auto text-sm text-muted">Sent {formatWhen(item.created_at)}</span>
                      </div>
                      <h2 className="mt-3 font-sans text-lg font-medium tracking-normal">
                        Waiting {waitingText(item.waiting_hours).toLowerCase()}
                        <span className="font-normal text-muted">
                          {" about "}
                          {item.listing ? (
                            <Link href={`/listings/${item.listing.slug}`} className="text-primary-ink hover:underline">
                              {item.listing.title}
                            </Link>
                          ) : (
                            "a listing with no public page"
                          )}
                        </span>
                      </h2>
                      <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-muted">Held by</dt>
                          <dd className="text-ink">{heldBy(item)}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Stage</dt>
                          <dd className="text-ink">{item.stage_label}</dd>
                        </div>
                        {item.reminded_at && (
                          <div>
                            <dt className="text-muted">Reminder sent</dt>
                            <dd className="text-ink">{formatWhen(item.reminded_at)}</dd>
                          </div>
                        )}
                        {item.escalated_at && item.organisation_id && (
                          <div>
                            <dt className="text-muted">Owners told</dt>
                            <dd className="text-ink">{formatWhen(item.escalated_at)}</dd>
                          </div>
                        )}
                      </dl>
                      {item.organisation_id && (
                        <p className="mt-4 border-t border-line pt-4">
                          <Link
                            href={`/admin/organisations/${item.organisation_id}`}
                            className="inline-flex min-h-11 items-center font-medium text-primary-ink hover:underline"
                          >
                            Open the organisation<span className="sr-only"> that holds {item.reference}</span>
                          </Link>
                        </p>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
            <Pagination
              className="mt-8"
              page={loaded.data.page}
              totalPages={loaded.data.total_pages}
              hrefFor={(value) => hrefFor(hours, value)}
              label="Requests nobody has answered"
            />
          </>
        )}
      </div>
    </>
  );
}

/** `/admin/unanswered-requests`: routed requests with no reply (API 0.76.0). */
export function UnansweredRequests() {
  return <AdminGate>{() => <List />}</AdminGate>;
}
