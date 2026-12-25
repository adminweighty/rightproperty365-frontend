/*
 * The BRD section 9 figures of the admin report (API 0.82.0). Pure: no
 * imports, so `npm test` runs it.
 */

export type ReportKpis = {
  listings: {
    expired: number;
    relisted: number;
    /** relisted / expired, 0 to 1; null when nothing expired. */
    relist_rate: number | null;
    published_now: number;
    median_days_published: number | null;
  };
  invoices: { issued: number; paid: number; overdue: number };
};

export type KpiTile = { label: string; value: string; note: string };

/** "25%" from 0.25; "No expiries" when the rate is null. */
export function rateText(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return "No expiries";
  return `${Math.round(rate * 1000) / 10}%`;
}

/** "12.5 days", "1 day"; "None published" for null. */
export function daysText(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return "None published";
  return days === 1 ? "1 day" : `${days} days`;
}

/** The tiles of the report, in reading order; none for an API older than 0.82.0. */
export function kpiTiles(kpis: ReportKpis | undefined | null): KpiTile[] {
  if (!kpis) return [];
  const { listings, invoices } = kpis;
  return [
    {
      label: "Relist rate",
      value: rateText(listings.relist_rate),
      note: listings.expired === 0 ? "No listing expired in these days." : `${listings.relisted} of ${listings.expired} expired listings were published again.`,
    },
    { label: "Listings expired", value: String(listings.expired), note: "Publication periods that ended in these days." },
    {
      label: "Median days published",
      value: daysText(listings.median_days_published),
      note: `Across the ${listings.published_now} ${listings.published_now === 1 ? "listing" : "listings"} on the site now.`,
    },
    { label: "Invoices issued", value: String(invoices.issued), note: "Issued in these days." },
    { label: "Invoices paid", value: String(invoices.paid), note: "Paid in full in these days." },
    { label: "Invoices overdue", value: String(invoices.overdue), note: "Overdue now, whatever the days chosen." },
  ];
}

/** The same figures as spreadsheet rows. */
export function kpiCsvRows(kpis: ReportKpis | undefined | null): (string | number)[][] {
  const tiles = kpiTiles(kpis);
  if (tiles.length === 0) return [];
  return [["Key figures", "Value", "Note"], ...tiles.map((tile) => [tile.label, tile.value, tile.note])];
}
