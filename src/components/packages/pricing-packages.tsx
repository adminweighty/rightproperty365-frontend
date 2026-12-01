import { Check } from "lucide-react";
import type { FoundingOffer, PlanPrice, SubscriptionPlan } from "@/lib/api/subscriptions";
import { cn } from "@/lib/cn";
import { formatAmount } from "@/lib/subscriptions";

/**
 * The pricing packages on offer (API 0.63.0, `GET /v1/pricing`): what an
 * agency pays every three months, how many listings it can have live at
 * once, and what comes with it. The same in every country. A founding price
 * is shown beside the standard one only while the offer is on and places are
 * left; nothing is worked out here that the API did not send.
 */

const listingsOf = (plan: SubscriptionPlan) => plan.features.find((feature) => feature.code === "MAX_ACTIVE_LISTINGS");

/** The price to lead with: the quarterly one in US dollars, else the first quarterly, else the first. */
function leadPrice(plan: SubscriptionPlan): PlanPrice | null {
  const quarterly = plan.prices.filter((price) => price.period === "QUARTERLY");
  return quarterly.find((price) => price.currency_code === "USD") ?? quarterly[0] ?? plan.prices[0] ?? null;
}

const periodWords = (price: PlanPrice) => (price.period === "QUARTERLY" ? "every 3 months" : "a year");

/** "USD 83.00 a month": a quarterly or yearly price spread over its months, for comparison only. */
function perMonth(price: PlanPrice): string | null {
  const months = price.period === "QUARTERLY" ? 3 : 12;
  const value = Number(price.amount);
  if (!Number.isFinite(value)) return null;
  return `about ${formatAmount((value / months).toFixed(2), price.currency_code)} a month`;
}

export function PricingPackages({ packages, founding }: { packages: SubscriptionPlan[]; founding: FoundingOffer }) {
  const offered = founding.enabled && founding.places_left > 0;
  // The package with the most listings is the one drawn as the featured card.
  const featured = packages.length > 1 ? packages[packages.length - 1].id : null;
  return (
    <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {packages.map((plan) => {
        const price = leadPrice(plan);
        const listings = listingsOf(plan);
        const others = plan.prices.filter((item) => item !== price);
        const isFeatured = plan.id === featured;
        return (
          <li key={plan.id} className="flex">
            <article
              aria-labelledby={`package-${plan.id}`}
              className={cn("flex w-full flex-col rounded-xl border bg-surface p-6 shadow-xs", isFeatured ? "border-primary shadow-md ring-1 ring-primary" : "border-line")}
            >
              <h2 id={`package-${plan.id}`} className="font-sans text-sm font-bold uppercase tracking-wide text-primary-ink">
                {plan.name}
              </h2>
              {price ? (
                <p className="mt-2">
                  <span className="text-4xl font-bold tabular-nums tracking-tight text-ink">{formatAmount(price.amount, price.currency_code)}</span>
                  <span className="ml-2 text-sm font-medium text-muted">{periodWords(price)}</span>
                </p>
              ) : (
                <p className="mt-2 text-lg font-medium text-muted">Ask us for the price</p>
              )}
              <p className="mt-1 text-sm text-muted">
                {listings ? (listings.limit === null ? "Unlimited live listings" : `${listings.limit} live ${listings.limit === 1 ? "listing" : "listings"}`) : "Live listings as agreed"}
                {price && perMonth(price) ? ` · ${perMonth(price)}` : ""}
              </p>
              {plan.description && <p className="mt-3 text-sm leading-relaxed text-muted">{plan.description}</p>}
              {plan.benefits.length > 0 && (
                <ul className="mt-4 space-y-2 text-sm text-ink">
                  {plan.benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden="true" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-auto pt-5">
                {others.length > 0 && (
                  <p className="text-sm text-muted">
                    Also: {others.map((item) => `${formatAmount(item.amount, item.currency_code)} ${periodWords(item)}`).join(", ")}
                  </p>
                )}
                {offered && price?.founding_amount && (
                  <p className="mt-2 rounded-md bg-accent-soft px-3 py-2 text-sm text-ink">
                    Founding price: <span className="font-bold tabular-nums">{formatAmount(price.founding_amount, price.currency_code)}</span> {periodWords(price)}
                  </p>
                )}
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}

/** The words under the cards about the founding offer, or nothing when it is not offered. */
export function FoundingNote({ founding }: { founding: FoundingOffer }) {
  if (!founding.enabled || founding.places_left <= 0) return null;
  return (
    <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted">
      Founding prices are for the first {founding.places} subscribers and stay the same for {founding.lock_months} months from the first payment.{" "}
      <span className="font-medium text-ink">
        {founding.places_left} {founding.places_left === 1 ? "place is" : "places are"} left.
      </span>
    </p>
  );
}
