import type { Metadata } from "next";
import { Suspense } from "react";
import { OrganisationList } from "@/components/admin/organisation-list";
import { Container } from "@/components/ui/container";
import { load } from "@/lib/api/server/load";
import { getAllCountries, getCatalogue } from "@/lib/api/server/reference";

export const metadata: Metadata = { title: "Organisations", robots: { index: false, follow: false } };

/** The organisations are read in the browser with the administrator's session; only the filter options come from the server. */
async function WithOptions() {
  const [catalogue, countries] = await Promise.all([load(getCatalogue), load(getAllCountries)]);
  const kinds = catalogue.ok ? (catalogue.data.sets.organisation_kinds ?? []).map(({ code, label }) => ({ value: code, label })) : [];
  const markets = countries.ok
    ? countries.data
        .map(({ code, name }) => ({ value: code, label: name, keywords: [code] }))
        .sort((a, b) => a.label.localeCompare(b.label, "en-GB"))
    : [];
  return <OrganisationList kinds={kinds} countries={markets} />;
}

export default function OrganisationsPage() {
  return (
    <Container className="max-w-5xl py-10 md:py-14">
      <Suspense fallback={<div className="h-64 rounded-lg bg-sunken" aria-busy="true" />}>
        <WithOptions />
      </Suspense>
    </Container>
  );
}
