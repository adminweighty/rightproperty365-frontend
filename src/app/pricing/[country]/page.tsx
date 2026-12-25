import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

type Props = PageProps<"/pricing/[country]">;

// The packages are the same in every country since API 0.63.0, so a
// country's page is the pricing page.
export const metadata: Metadata = { robots: { index: false, follow: true } };

/** Cache Components needs at least one param to build the route's shell. This is never a country. */
export function generateStaticParams() {
  return [{ country: "not-prerendered" }];
}

/** `/pricing/<country>`: moved to `/pricing`. */
export default async function CountryPricingPage({ params }: Props) {
  const { country } = await params;
  if (!/^[a-z]{2}$/i.test(country)) notFound();
  permanentRedirect("/pricing");
}
