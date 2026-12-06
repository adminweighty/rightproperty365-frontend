/**
 * Whether a click on a link starts a navigation to another page of this site
 * that the app handles itself (so the browser shows no loading sign of its
 * own). Used by the progress bar at the top of the page.
 */
export type LinkClick = {
  /** The link's resolved address (`anchor.href`). */
  href: string;
  target?: string | null;
  download?: boolean;
  /** `event.button`: 0 is the main button. */
  button: number;
  /** A modifier key was held: the link opens in a new tab or window, or is saved. */
  modified: boolean;
};

export function startsPageNavigation(click: LinkClick, current: string): boolean {
  if (click.button !== 0 || click.modified || click.download) return false;
  if (click.target && click.target !== "_self") return false;
  let to: URL;
  let from: URL;
  try {
    from = new URL(current);
    to = new URL(click.href, from);
  } catch {
    return false;
  }
  if (to.origin !== from.origin) return false;
  // The same page (a jump to a heading, or the page itself): nothing loads.
  return to.pathname !== from.pathname || to.search !== from.search;
}
