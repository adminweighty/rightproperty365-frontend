import { Check } from "lucide-react";
import type { FoundingOffer, PlanPrice, SubscriptionPlan } from "@/lib/api/subscriptions";
import { formatAmount, formatDay, PERIODS, PLAN_CATEGORIES, planCategory, priceWords, unitRange } from "@/lib/subscriptions";

/**
 * The fees on offer (`GET /v1/pricing`): every line of the fees and pricing
 * schedule (API 0.70.0), grouped by what it is for. A plan priced per
 * property says so, with how many properties it is for; the other terms it
 * can be paid for are listed under it. The same in every country. Nothing is
 * worked out here that the API did not send.
 */

const listingsOf = (plan: SubscriptionPlan) => plan.features.find((feature) => feature.code === "MAX_ACTIVE_LISTINGS");

const periodRank = (period: string) => {
  const rank = (PERIODS as readonly string[]).indexOf(period);
  return rank < 0 ? PERIODS.length : rank;
};

/** The prices in US dollars when there are any, else all of them; shortest period first. */
function shownPrices(plan: SubscriptionPlan): PlanPrice[] {
  const usd = plan.prices.filter((price) => price.currency_code === "USD");
  return [...(usd.length > 0 ? usd : plan.prices)].sort((a, b) => periodRank(a.period) - periodRank(b.period));
}

/** The price to lead with: the monthly one, else the shortest period. */
function leadPrice(prices: PlanPrice[]): PlanPrice | null {
  return prices.find((price) => price.period === "MONTHLY") ?? prices[0] ?? null;
}

/** "USD 15.00" and "per property a month", apart, so the amount can be drawn large. */
function priceParts(price: PlanPrice, plan: SubscriptionPlan): [string, string] {
  const amount = formatAmount(price.amount, price.currency_code);
  return [amount, priceWords(price, plan).slice(amount.length).trim()];
}

/** What the plan lets an account have live, in words; "" when it sets nothing. */
function limitWords(plan: SubscriptionPlan): string {
  const range = unitRange(plan);
  if (range) return range;
  if (plan.unit_label) return "";
  const listings = listingsOf(plan);
  if (!listings) return "";
  return listings.limit === null ? "Unlimited live listings" : `${listings.limit} live ${listings.limit === 1 ? "listing" : "listings"}`;
}

function PlanCard({ plan, founding }: { plan: SubscriptionPlan; founding: boolean }) {
  const prices = shownPrices(plan);
  const price = leadPrice(prices);
  const others = prices.filter((item) => item !== price);
  const limit = limitWords(plan);
  return (
    <article aria-labelledby={`package-${plan.id}`} className="flex w-full flex-col rounded-xl border border-line bg-surface p-6 shadow-xs">
      <h3 id={`package-${plan.id}`} className="font-sans text-sm font-bold uppercase tracking-wide text-primary-ink">
        {plan.name}
      </h3>
      {price ? (
        <p className="mt-2">
          <span className="text-3xl font-bold tabular-nums tracking-tight text-ink">{priceParts(price, plan)[0]}</span>
          {priceParts(price, plan)[1] && <span className="ml-2 text-sm font-medium text-muted">{priceParts(price, plan)[1]}</span>}
        </p>
      ) : (
        <p className="mt-2 text-lg font-medium text-muted">Ask us for the price</p>
      )}
      {limit && <p className="mt-1 text-sm font-medium text-ink">{limit}</p>}
      {plan.offer_ends_on && <p className="mt-2 w-fit rounded-md bg-accent-soft px-3 py-1 text-sm text-ink">Register by {formatDay(plan.offer_ends_on)}</p>}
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
      {(others.length > 0 || (founding && price?.founding_amount)) && (
        <div className="mt-auto pt-5">
          {others.length > 0 && <p className="text-sm text-muted">Also: {others.map((item) => priceWords(item, plan)).join(", ")}</p>}
          {founding && price?.founding_amount && (
            <p className="mt-2 rounded-md bg-accent-soft px-3 py-2 text-sm text-ink">
              Founding price: <span className="font-bold tabular-nums">{formatAmount(price.founding_amount, price.currency_code)}</span>
            </p>
          )}
        </div>
      )}
    </article>
  );
}

export function PricingPackages({ packages, founding }: { packages: SubscriptionPlan[]; founding: FoundingOffer }) {
  const offered = founding.enabled && founding.places_left > 0;
  const groups = PLAN_CATEGORIES.map((category) => ({ category, plans: packages.filter((plan) => planCategory(plan) === category.code) })).filter(
    (group) => group.plans.length > 0,
  );
  return (
    <>
      {groups.length > 1 && (
        <nav aria-label="Sections of the price list" className="flex flex-wrap gap-2">
          {groups.map(({ category }) => (
            <a
              key={category.code}
              href={`#fees-${category.code.toLowerCase()}`}
              className="rounded-full border border-line-strong bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-sunken hover:text-primary-ink"
            >
              {category.label}
            </a>
          ))}
        </nav>
      )}
      {groups.map(({ category, plans }) => (
        <section key={category.code} id={`fees-${category.code.toLowerCase()}`} aria-labelledby={`fees-${category.code.toLowerCase()}-title`} className="mt-12 scroll-mt-24 first:mt-0">
          <h2 id={`fees-${category.code.toLowerCase()}-title`} className="text-2xl md:text-3xl">
            {category.label}
          </h2>
          <p className="mt-2 max-w-3xl text-muted">{category.intro}</p>
          <ul className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <li key={plan.id} className="flex">
                <PlanCard plan={plan} founding={offered} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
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
