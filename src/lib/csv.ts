/**
 * A spreadsheet file (CSV) built in the browser from figures already on the
 * page, for the reports whose export is not made by the API. Pure functions
 * with no imports, so `npm test` runs them directly.
 */

export type CsvCell = string | number | null | undefined;
export type CsvRow = CsvCell[];

/**
 * One cell as CSV text. A cell that a spreadsheet would run as a formula
 * (it starts with =, +, - or @, or a tab or carriage return) gets a leading
 * apostrophe, so text typed by a customer can never become a formula in the
 * file an administrator opens. A number is written as it is.
 */
export function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Rows as CSV text with Windows line endings, which every spreadsheet reads. */
export function toCsv(rows: CsvRow[]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** A name safe for a file: lower case, letters, digits and dashes. */
export function fileSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "report"
  );
}
