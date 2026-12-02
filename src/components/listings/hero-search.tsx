import { Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { GetForm } from "@/components/listings/get-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { SearchableSelect, type SelectItem } from "@/components/ui/searchable-select";
import { cn } from "@/lib/cn";
import { selectGroups, selectOption, type SearchOptions } from "@/lib/search-options";

type Props = {
  /** Every list in the form, built from the API by `buildSearchOptions`. */
  options: SearchOptions;
  className?: string;
};

/**
 * The landing-page search, straight on the hero's tinted photograph (white words, solid fields): one tab per deal
 * type over one Location select (countries, regions, cities and suburbs in
 * one list, sent as `location=region:harare`), property type, highest price
 * (only when every listing is priced in one currency) and bedrooms, with a
 * link to the advanced search. The tabs
 * are native radio buttons and the whole thing is a GET form, so it works
 * without JavaScript and with a keyboard (arrow keys switch tabs). All lists
 * come from the API.
 */
export function HeroSearch({ options, className }: Props) {
  // One list of every kind of place. The value says which kind: "region:harare".
  const places = (label: string, kind: string, items: SearchOptions["countries"]): SelectItem[] =>
    items.length > 0 ? [{ label, options: items.map((option) => selectOption(option, `${kind}:`)) }] : [];
  // Regions and cities under their country, for the countries that have listings.
  const perCountry = (label: string, kind: string, items: SearchOptions["regions"]): SelectItem[] =>
    options.countries.flatMap((country) =>
      places(`${label} of ${country.label}`, kind, items.filter((item) => item.country === country.value)),
    );
  const locations: SelectItem[] = [
    { value: "", label: "Any location" },
    ...places("Country", "country", options.countries),
    ...perCountry("Regions and provinces", "region", options.regions),
    ...perCountry("Cities and towns", "city", options.cities),
    ...selectGroups(options.suburbs, "suburb:").map((group) => ({ ...group, label: `Suburbs of ${group.label}` })),
  ];

  return (
    <GetForm
      action="/listings"
      role="search"
      aria-label="Property search"
      className={cn("text-left", className)}
    >
      {options.deals.length > 0 && (
        <fieldset className="flex justify-center border-b border-white/40">
          <legend className="sr-only">Buy or rent</legend>
          {options.deals.map((deal, index) => (
            <label
              key={deal.value}
              className="relative flex min-h-12 min-w-28 cursor-pointer items-center justify-center px-5 text-base font-semibold text-white/80 transition-colors hover:text-white has-checked:text-white has-checked:after:absolute has-checked:after:inset-x-0 has-checked:after:-bottom-px has-checked:after:h-[3px] has-checked:after:rounded-full has-checked:after:bg-white has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-white"
            >
              <input
                type="radio"
                name="deal"
                value={deal.value}
                defaultChecked={index === 0}
                className="sr-only"
              />
              {deal.label}
            </label>
          ))}
        </fieldset>
      )}

      <div
        className={cn(
          // The fields are solid: the hero's text shadow stops here, and their own text colour returns.
          "mt-3 grid gap-3 text-ink [text-shadow:none] sm:grid-cols-2",
          // One row on a wide screen: the place is the widest field, the button only as wide as its words.
          options.currency ? "lg:grid-cols-[1.6fr_1.2fr_1fr_1fr_auto]" : "lg:grid-cols-[1.8fr_1.3fr_1fr_auto]",
        )}
      >
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="hero-location" className="sr-only">
            Location: country, region, city or suburb
          </label>
          <SearchableSelect id="hero-location" name="location" defaultValue="" options={locations} />
        </div>
        <div>
          <label htmlFor="hero-property-type" className="sr-only">
            Property type
          </label>
          <SearchableSelect
            id="hero-property-type"
            name="property_type"
            defaultValue=""
            options={[{ value: "", label: "Any property type" }, ...selectGroups(options.propertyTypes)]}
          />
        </div>
        {/* A price needs one currency. Listings in several are filtered by price in the advanced search. */}
        {options.currency && (
          <div>
            <label htmlFor="hero-max-price" className="sr-only">
              Highest price in {options.currency}
            </label>
            <Input
              id="hero-max-price"
              name="max_price"
              type="number"
              inputMode="numeric"
              min={0}
              step="any"
              placeholder={`Highest price (${options.currency})`}
            />
          </div>
        )}
        <div>
          <label htmlFor="hero-bedrooms" className="sr-only">
            Bedrooms
          </label>
          <SearchableSelect
            id="hero-bedrooms"
            name="bedrooms_min"
            defaultValue=""
            options={[
              { value: "", label: "Any bedrooms" },
              ...options.bedrooms.map((option) => ({ value: option.value, label: `${option.label} bedrooms` })),
            ]}
          />
        </div>
        <Button type="submit">
          <Search className="size-4" aria-hidden="true" />
          Search
        </Button>
      </div>
      <p className="mt-1 text-center">
        <Link
          href="/listings?advanced=1#advanced-search"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-white hover:underline"
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Advanced search
        </Link>
      </p>
    </GetForm>
  );
}
