import { Bath, BedDouble, MapPin, Maximize2, Moon, Play, Users } from "lucide-react";
import Link from "next/link";
import { AdvertiserCompact } from "@/components/listings/advertiser";
import { ListingMedia } from "@/components/listings/listing-media";
import { SaveListingButton } from "@/components/listings/save-listing-button";
import { Stagger } from "@/components/motion/stagger";
import type { Placement } from "@/lib/analytics/core";
import type { Listing } from "@/lib/api/types";
import { formatArea, formatMoney, pricePeriodLabel } from "@/lib/format";
import { shortPlace } from "@/lib/places";
import { rentalKindLabel } from "@/lib/tradesmen";

/** code -> label of the API's `price_periods` set: "per month", "per night". */
export type PeriodLabels = Record<string, string>;

/**
 * The dates and guests of the search a card was found by. They travel in the
 * link to a short stay, so its request form starts from them.
 */
export type StayQuery = { check_in?: string; check_out?: string; guests?: number };

type PriceProps = { listing: Listing; periods?: PeriodLabels; className?: string };

/** The price in the listing's own currency, and what it is charged per when it is a rental. */
export function ListingPrice({ listing, periods, className }: PriceProps) {
  // A venue is hired by the hour (API 0.68.0): its card leads with the hourly rate, not a monthly rent.
  const hourly = listing.rental_kind === "venue" && listing.hourly_booking?.enabled ? listing.hourly_booking : null;
  if (hourly) {
    return (
      <p className={className}>
        <span className="font-display font-bold tabular-nums text-ink">
          {formatMoney({ amount: hourly.rate_per_hour, currency: hourly.currency })}
        </span>
        <span className="ml-1 text-sm text-muted">per hour</span>
      </p>
    );
  }
  return (
    <p className={className}>
      <span className="font-display font-bold tabular-nums text-ink">
        {formatMoney(listing.price)}
      </span>
      {listing.price_period && (
        <span className="ml-1 text-sm text-muted">{pricePeriodLabel(listing.price_period, periods)}</span>
      )}
    </p>
  );
}

const factIcon = "size-4 shrink-0 text-primary-ink";
const factValue = "font-semibold text-ink";

/**
 * Bedrooms, bathrooms and area on one line. A short stay leads with how many
 * it sleeps and ends with its shortest stay instead of its area. A value the
 * listing does not have is left out.
 */
export function ListingFacts({ listing }: { listing: Listing }) {
  const area = listing.floor_area ?? listing.land_area;
  const guests = listing.max_guests ?? null;
  const minNights = listing.min_nights ?? null;
  const isStay = guests !== null || minNights !== null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      {guests !== null && (
        <li className="flex items-center gap-1.5">
          <Users className={factIcon} aria-hidden="true" />
          <span>
            Sleeps <span className={factValue}>{guests}</span>
          </span>
        </li>
      )}
      {listing.bedrooms !== null && (
        <li className="flex items-center gap-1.5">
          <BedDouble className={factIcon} aria-hidden="true" />
          <span>
            <span className={factValue}>{listing.bedrooms}</span> <span className="sr-only">bedrooms</span>
            <span aria-hidden="true">bed</span>
          </span>
        </li>
      )}
      {listing.bathrooms !== null && (
        <li className="flex items-center gap-1.5">
          <Bath className={factIcon} aria-hidden="true" />
          <span>
            <span className={factValue}>{listing.bathrooms}</span> <span className="sr-only">bathrooms</span>
            <span aria-hidden="true">bath</span>
          </span>
        </li>
      )}
      {minNights !== null && (
        <li className="flex items-center gap-1.5">
          <Moon className={factIcon} aria-hidden="true" />
          <span>
            <span className={factValue}>{minNights}</span> {minNights === 1 ? "night" : "nights"} minimum
          </span>
        </li>
      )}
      {area !== null && !isStay && (
        <li className="flex items-center gap-1.5">
          <Maximize2 className={factIcon} aria-hidden="true" />
          <span className={factValue}>{formatArea(area)}</span>
        </li>
      )}
    </ul>
  );
}

const tag = "rounded-sm px-2 py-1 text-xs font-semibold shadow-xs";

/** The listing's address, carrying the stay of the search to a listing that can be stayed in. */
function listingHref(listing: Listing, stay: StayQuery | undefined): string {
  const path = `/listings/${listing.slug}`;
  if (!stay || listing.max_guests == null) return path;
  const query = new URLSearchParams();
  if (stay.check_in && stay.check_out) {
    query.set("check_in", stay.check_in);
    query.set("check_out", stay.check_out);
  }
  if (stay.guests) query.set("guests", String(stay.guests));
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

type CardProps = {
  listing: Listing;
  isNew?: boolean;
  periods?: PeriodLabels;
  stay?: StayQuery;
  /**
   * How soon the photo loads. "high": the first card of a results page, the
   * largest thing on a phone screen. "eager": the rest of the first row.
   * Unset: when the card nears the screen.
   */
  photoLoading?: "high" | "eager";
  /**
   * Where the card is shown and its 1-based position there, for the
   * first-party impression count (src/lib/analytics). Only data attributes:
   * the card stays a server component and the page stays cached.
   */
  impression?: { placement: Placement; rank: number };
};

/**
 * A listing in a grid or a row: a large photo with the status tag on it, then
 * price, title and place, and a bottom row with the facts on the left and, at
 * the far right, who advertises it: logo, name and the Verified mark. Where
 * the two do not fit side by side the advertiser drops below, still on the
 * right. The advertiser is text and an image, not a link: the card is one link,
 * with the save heart at the top right of the photo as the one other control
 * (a sibling of the link, drawn above it). The place is whatever the listing
 * names (suburb and city, or city and country); a listing that names none has
 * no place line.
 */
export function ListingCard({ listing, isNew, periods, stay, photoLoading, impression }: CardProps) {
  const place = shortPlace(listing);
  return (
    <article
      data-rp-impression={impression?.placement}
      data-rp-listing={impression ? listing.id : undefined}
      data-rp-rank={impression?.rank}
      className="group frame-brand flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-xs transition-[box-shadow,translate] duration-200 ease-standard hover:shadow-md focus-within:shadow-md">
      <div className="relative">
        <ListingMedia
          photo={listing.photos[0]}
          sizes="(min-width: 1280px) 300px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          priority={photoLoading === "high"}
          eager={photoLoading === "eager"}
          zoomOnHover
          className="aspect-[3/2]"
        />
        <div className="absolute left-3 right-16 top-3 flex flex-wrap gap-1.5">
          {/* A rental says which kind it is (API 0.68.0): "Long-term rental", "Short-let" or "Venue". A sale keeps its deal. */}
          <span className={`${tag} bg-primary text-on-primary`}>{rentalKindLabel(listing.rental_kind) ?? listing.deal.label}</span>
          {isNew && <span className={`${tag} bg-surface text-ink`}>New</span>}
          {listing.featured && <span className={`${tag} sheen bg-brand-accent text-brand-deep`}>{listing.placement?.label ?? "Featured"}</span>}
          {listing.has_video && (
            <span className={`${tag} inline-flex items-center gap-1 bg-surface text-ink`}>
              <Play className="size-3 fill-current" aria-hidden="true" />
              Video tour
            </span>
          )}
        </div>
        {/* Above the stretched link, and outside it: the card link and the heart are two separate controls. */}
        <SaveListingButton listingId={listing.id} title={listing.title} className="absolute right-3 top-3 z-20" />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <ListingPrice listing={listing} periods={periods} className="text-xl" />
        <h3 className="font-sans text-[0.9375rem] font-medium leading-snug tracking-normal text-ink">
          {/* The stretched link makes the whole card one target. */}
          <Link
            href={listingHref(listing, stay)}
            className="outline-none after:absolute after:inset-0 after:rounded-lg group-hover:underline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
          >
            {listing.title}
          </Link>
        </h3>
        {place && (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            {place}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-t border-line pt-2.5">
          <ListingFacts listing={listing} />
          <AdvertiserCompact advertiser={listing.advertiser} className="ml-auto" />
        </div>
      </div>
    </article>
  );
}

type GridProps = {
  listings: Listing[];
  periods?: PeriodLabels;
  stay?: StayQuery;
  /** Counts each card as an impression in this placement. Unset: not counted (no placement fits). */
  placement?: Placement;
  /** Cards before this grid in the same placement (earlier result pages), so ranks run on. */
  rankOffset?: number;
};

/** A card rises a little under the pointer. The `li` is what is hovered, so the card does not move out from under it. */
export const cardLift = "motion-safe:[&:hover>article]:-translate-y-1";

/**
 * The cards come in row by row as they are scrolled to. The first row only
 * moves and never fades: its photos load first and are the largest thing on
 * the screen of a results page.
 */
export function ListingGrid({ listings, periods, stay, placement, rankOffset = 0 }: GridProps) {
  return (
    <Stagger as="ul" solid={4} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {listings.map((listing, index) => (
        <li key={listing.id} className={`flex [&>article]:w-full ${cardLift}`}>
          <ListingCard
            listing={listing}
            periods={periods}
            stay={stay}
            // The first row is on screen when the page opens: do not wait for it.
            photoLoading={index === 0 ? "high" : index < 3 ? "eager" : undefined}
            impression={placement ? { placement, rank: rankOffset + index + 1 } : undefined}
          />
        </li>
      ))}
    </Stagger>
  );
}
