"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, type ReactNode } from "react";
import { RoleGate } from "@/components/admin/admin-gate";
import { BackLink, EmptyState, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { ASSIST_ROLES, getAssistedAccount, listAssistedAccounts, type AssistedAccount } from "@/lib/api/assisted";
import { ASSISTED_LISTINGS_PATH, listingsHref } from "@/lib/listing-scope";
import { pageFrom } from "@/lib/request-filters";

const WHAT = "listings managed for an account";

function hrefFor(q: string, page = 1) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `${ASSISTED_LISTINGS_PATH}?${text}` : ASSISTED_LISTINGS_PATH;
}

/** Who the account lists for, in a few words. */
function listsFor(account: AssistedAccount): string {
  const names = account.organisations.map((organisation) => `${organisation.name} (${organisation.role_label})`);
  if (account.direct_owner) names.push("their own property");
  return names.join(", ");
}

function Accounts() {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").slice(0, 200);
  const page = pageFrom(params.get("page"));
  const load = useCallback(() => listAssistedAccounts(q, page), [q, page]);
  const { state, reload } = useApi(load);
  const data = state.status === "ready" ? state.data : state.status === "loading" ? state.previous : undefined;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / Math.max(1, data.page_size))) : 1;

  return (
    <>
      <BackLink href="/admin">Administration</BackLink>
      <h1 className="mt-1 text-4xl">Upload a listing for an account</h1>
      <p className="mt-2 max-w-2xl leading-relaxed text-muted">
        For an advertiser who needs help. Find their account, then add or change their listings as they would
        themselves. The listing belongs to them, counts towards their package and is reviewed before it is public.
        Everything you change is recorded in the audit log.
      </p>

      {/* A plain GET form: the search lives in the address. */}
      <form
        action={ASSISTED_LISTINGS_PATH}
        role="search"
        aria-label="Find an account"
        className="mt-8 grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[1fr_auto] sm:items-end"
      >
        <Field id="assisted-q" label="Name or email">
          <Input id="assisted-q" name="q" type="search" defaultValue={q} key={q} maxLength={200} autoComplete="off" />
        </Field>
        <Button type="submit">
          <Search className="size-4" aria-hidden="true" />
          Search
        </Button>
      </form>

      <div className="mt-6">
        {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
        {state.status === "loading" && !data && <LoadingBlock label="Loading the accounts" rows={3} />}
        {data && (
          <p className="text-sm text-muted" role="status">
            {data.total === 1 ? "1 active account" : `${data.total} active accounts`}
            {totalPages > 1 && ` · page ${data.page} of ${totalPages}`}
          </p>
        )}
        {data && data.items.length === 0 && (
          <div className="mt-4">
            <EmptyState
              title={q ? "No active account matches that search" : "No accounts yet"}
              action={q ? <ButtonLink href={ASSISTED_LISTINGS_PATH} variant="secondary">Clear the search</ButtonLink> : undefined}
            />
          </div>
        )}
        {data && data.items.length > 0 && (
          <ul className="mt-4 space-y-3" aria-busy={state.status === "loading" || undefined}>
            {data.items.map((account) => (
              <li key={account.id}>
                <article className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface p-4 shadow-xs sm:p-5">
                  <div className="min-w-0">
                    <h2 className="font-sans text-lg font-semibold tracking-normal">{account.name || account.email}</h2>
                    <p className="mt-1 break-all text-sm text-muted">{account.email}</p>
                    {account.can_list ? (
                      <p className="mt-2 text-sm text-muted">Lists for {listsFor(account)}</p>
                    ) : (
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
                        <Badge tone="neutral">Cannot list</Badge>
                        {account.reason}
                      </p>
                    )}
                  </div>
                  {account.can_list && (
                    <ButtonLink href={listingsHref(account.id)} variant="secondary">
                      Manage listings
                      <span className="sr-only"> of {account.name || account.email}</span>
                    </ButtonLink>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={data.page} totalPages={totalPages} hrefFor={(value) => hrefFor(q, value)} label="Accounts" className="mt-8" />}
      </div>
    </>
  );
}

/** `/admin/assisted-listings` (SUPER_ADMIN, PLATFORM_ADMIN, FINANCE_ADMIN). */
export function AssistedAccounts() {
  return (
    <RoleGate roles={ASSIST_ROLES} what={WHAT}>
      {() => <Accounts />}
    </RoleGate>
  );
}

function Shell({ accountId, children }: { accountId: string; children: ReactNode }) {
  const load = useCallback(() => getAssistedAccount(accountId), [accountId]);
  const { state, reload } = useApi(load);
  if (state.status === "loading") return <LoadingBlock label="Loading the account" />;
  if (state.status === "error") {
    return (
      <>
        <BackLink href={ASSISTED_LISTINGS_PATH}>Choose an account</BackLink>
        <div className="mt-4">
          <LoadError failure={state.failure} onRetry={reload} />
        </div>
      </>
    );
  }
  const { account } = state.data;
  return (
    <>
      <Alert tone="info" title={`You are managing listings for ${account.name || account.email}`} className="mb-8">
        <p>
          {account.email}. What you add or change here is theirs and is recorded in the audit log.{" "}
          <Link href={ASSISTED_LISTINGS_PATH} className="font-medium underline">
            Choose another account
          </Link>
        </p>
      </Alert>
      {account.can_list ? (
        children
      ) : (
        <div className="rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h1 className="text-2xl">Listings cannot be managed for this account</h1>
          <p className="mx-auto mt-2 max-w-md text-muted">{account.reason}</p>
          <ButtonLink href={ASSISTED_LISTINGS_PATH} variant="secondary" className="mt-6">
            Choose another account
          </ButtonLink>
        </div>
      )}
    </>
  );
}

/**
 * Wraps a listing screen an administrator opens for an account: who the
 * account is, a standing reminder of whose listings these are, and the screen
 * itself only when listings can be managed for the account.
 */
export function AssistedListingScreen({ accountId, children }: { accountId: string; children: ReactNode }) {
  return (
    <RoleGate roles={ASSIST_ROLES} what={WHAT}>
      {() => <Shell accountId={accountId}>{children}</Shell>}
    </RoleGate>
  );
}
