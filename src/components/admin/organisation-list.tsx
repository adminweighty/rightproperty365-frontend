"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { RoleGate } from "@/components/admin/admin-gate";
import { BackLink, EmptyState, formatWhen, LoadError, LoadingBlock } from "@/components/portal/portal-ui";
import { useApi } from "@/components/portal/use-api";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { SearchableSelect, type SelectOption } from "@/components/ui/searchable-select";
import { adminListOrganisations, ORGANISATION_STATUS, type OrganisationStatus } from "@/lib/api/admin-organisations";
import { titleFromCode, USER_READ_ROLES } from "@/lib/api/auth";
import { pageFrom } from "@/lib/request-filters";

const PATH = "/admin/organisations";
const STATUSES: OrganisationStatus[] = ["ACTIVE", "SUSPENDED", "CLOSED"];

type Props = {
  /** The kinds of organisation (code and label) from the API's reference data. */
  kinds: SelectOption[];
  /** Every country, by name. */
  countries: SelectOption[];
};

type Filters = { q: string; status: OrganisationStatus | ""; kind: string; market: string };

function hrefFor(filters: Filters, page = 1) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.market) params.set("market", filters.market);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `${PATH}?${text}` : PATH;
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

function Organisations({ kinds, countries }: Props) {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").slice(0, 200);
  const status = STATUSES.find((value) => value === params.get("status")) ?? "";
  const kind = /^[A-Z_]{1,60}$/.test(params.get("kind") ?? "") ? params.get("kind")! : "";
  const market = /^[A-Z]{2}$/.test(params.get("market") ?? "") ? params.get("market")! : "";
  const page = pageFrom(params.get("page"));
  const filters: Filters = { q, status, kind, market };

  const load = useCallback(
    () => adminListOrganisations({ q: q || undefined, status: status || undefined, kind: kind || undefined, market: market || undefined, page }),
    [q, status, kind, market, page],
  );
  const { state, reload } = useApi(load);
  const data = state.status === "ready" ? state.data : state.status === "loading" ? state.previous : undefined;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / Math.max(1, data.page_size))) : 1;
  const kindName = (code: string) => kinds.find((item) => item.value === code)?.label ?? titleFromCode(code);
  const countryName = (code: string) => countries.find((country) => country.value === code)?.label ?? code;
  const filtered = Boolean(q || status || kind || market);

  return (
    <>
      <BackLink href="/admin">Administration</BackLink>
      <h1 className="mt-1 text-4xl">Organisations</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Every agency, developer and other business, by name. Suspending one takes its listings and its directory profiles out of
        public view in one action.
      </p>

      {/* A plain GET form: the filters live in the address, so a view can be bookmarked. */}
      <form
        action={PATH}
        role="search"
        aria-label="Find organisations"
        className="mt-8 grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_10rem_13rem_13rem_auto] lg:items-end"
      >
        <Field id="organisations-q" label="Name">
          <Input id="organisations-q" name="q" type="search" defaultValue={q} key={q} maxLength={200} autoComplete="off" />
        </Field>
        <Field id="organisations-status" label="Status">
          <SearchableSelect
            id="organisations-status"
            name="status"
            defaultValue={status}
            options={[{ value: "", label: "Any status" }, ...STATUSES.map((value) => ({ value, label: ORGANISATION_STATUS[value].label }))]}
          />
        </Field>
        <Field id="organisations-kind" label="Kind">
          <SearchableSelect id="organisations-kind" name="kind" defaultValue={kind} options={[{ value: "", label: "Any kind" }, ...kinds]} />
        </Field>
        <Field id="organisations-market" label="Country">
          <SearchableSelect
            id="organisations-market"
            name="market"
            defaultValue={market}
            options={[{ value: "", label: "Every country" }, ...countries]}
          />
        </Field>
        <Button type="submit">
          <Search className="size-4" aria-hidden="true" />
          Search
        </Button>
      </form>

      <div className="mt-6">
        {state.status === "error" && <LoadError failure={state.failure} onRetry={reload} />}
        {state.status === "loading" && !data && <LoadingBlock label="Loading the organisations" rows={3} />}
        {data && (
          <p className="text-sm text-muted" role="status">
            {count(data.total, "organisation", "organisations")}
            {totalPages > 1 && ` · page ${data.page} of ${totalPages}`}
          </p>
        )}
        {data && data.items.length === 0 && (
          <div className="mt-4">
            <EmptyState
              title={filtered ? "No organisations match those filters" : "No organisations yet"}
              action={filtered ? <ButtonLink href={PATH} variant="secondary">Clear filters</ButtonLink> : undefined}
            />
          </div>
        )}
        {data && data.items.length > 0 && (
          <ul className="mt-4 space-y-3" aria-busy={state.status === "loading" || undefined}>
            {data.items.map((item) => {
              const shown = ORGANISATION_STATUS[item.status] ?? { label: titleFromCode(item.status), tone: "neutral" as const };
              return (
                <li key={item.id}>
                  <article className="group relative rounded-lg border border-line bg-surface p-4 shadow-xs transition-shadow hover:shadow-md focus-within:shadow-md sm:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={shown.tone}>{shown.label}</Badge>
                      <Badge tone="primary">{kindName(item.kind)}</Badge>
                    </div>
                    <h2 className="mt-3 font-sans text-lg font-semibold tracking-normal">
                      {/* The stretched link makes the whole card one target. */}
                      <Link
                        href={`${PATH}/${item.id}`}
                        className="outline-none after:absolute after:inset-0 after:rounded-lg group-hover:underline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
                      >
                        {item.name}
                      </Link>
                    </h2>
                    {item.suspension && <p className="mt-1 line-clamp-2 text-sm text-muted">Suspended: {item.suspension.reason}</p>}
                    <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
                      <span>{item.market_code ? countryName(item.market_code) : "No country"}</span>
                      <span>{count(item.members, "member", "members")}</span>
                      <span>{count(item.live_listings, "published listing", "published listings")}</span>
                      <span>Created {formatWhen(item.created_at)}</span>
                    </p>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
        {data && (
          <Pagination page={data.page} totalPages={totalPages} hrefFor={(value) => hrefFor(filters, value)} label="Organisations" className="mt-8" />
        )}
      </div>
    </>
  );
}

/** `/admin/organisations` (SUPER_ADMIN, PLATFORM_ADMIN, SUPPORT). */
export function OrganisationList(props: Props) {
  return (
    <RoleGate roles={USER_READ_ROLES} what="the organisations">
      {() => <Organisations {...props} />}
    </RoleGate>
  );
}
