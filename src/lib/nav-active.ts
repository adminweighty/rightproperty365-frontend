/**
 * Which item is the page being shown, as its `href`, or null when none is.
 *
 * An item is the current page when its path is the page's path or a parent of
 * it, and every query value in its address is in the page's address too. So
 * "Buy" (`/listings?deal=sale`) is current on a search for sale with any other
 * filters, and no item is current on a search with no deal. When several
 * match, the most specific wins: the longest path, then the most query values.
 * That makes "Hosts" (`/directory/hosts`) current on a host's profile, not
 * "Professionals" (`/directory`). An address with a `#` is a place on a page,
 * not a page, and is never current.
 */
export function activeNavHref(items: readonly { href: string }[], pathname: string, search = ""): string | null {
  const current = new URLSearchParams(search);
  let best: { href: string; score: number } | null = null;
  for (const { href } of items) {
    if (href.includes("#")) continue;
    const [path, query = ""] = href.split("?");
    if (pathname !== path && !(path !== "/" && pathname.startsWith(`${path}/`))) continue;
    const wanted = [...new URLSearchParams(query)];
    if (!wanted.every(([key, value]) => current.getAll(key).includes(value))) continue;
    const score = path.length * 100 + wanted.length;
    if (!best || score > best.score) best = { href, score };
  }
  return best?.href ?? null;
}
