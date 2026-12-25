/**
 * Site maintenance mode: the whole site is replaced by one "under
 * maintenance" page with a countdown.
 *
 * It is on while NEXT_PUBLIC_MAINTENANCE_UNTIL is set at build time. The value
 * is the time the countdown runs to, as an ISO date-time with an offset, for
 * example 2027-01-04T08:00:00+02:00. The site stays closed after that time:
 * maintenance ends only when the value is removed and the site is rebuilt.
 *
 * This file has no imports so that `src/proxy.ts` and the tests can use it.
 */

/** True when the site is under maintenance. Any non-blank value switches it on. */
export function siteUnderMaintenance(raw: string | undefined | null): boolean {
  return typeof raw === "string" && raw.trim() !== "";
}

/** The time the countdown runs to, in milliseconds, or null when there is none or it cannot be read. */
export function maintenanceEndsAt(raw: string | undefined | null): number | null {
  if (!siteUnderMaintenance(raw)) return null;
  const time = Date.parse((raw as string).trim());
  return Number.isNaN(time) ? null : time;
}

export type CountdownParts = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** True once the end time has been reached. */
  done: boolean;
};

/** Splits the time left into days, hours, minutes and seconds. Never negative. */
export function countdownParts(endsAt: number, now: number): CountdownParts {
  const left = Math.max(0, Math.floor((endsAt - now) / 1000));
  return {
    days: Math.floor(left / 86400),
    hours: Math.floor((left % 86400) / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
    done: left === 0,
  };
}

/** The end time as people read it, in Harare time: "Monday 4 January 2027 at 08:00". */
export function maintenanceEndLabel(endsAt: number): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Harare",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(endsAt));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")} at ${part("hour")}:${part("minute")}`;
}

/** Seconds for a Retry-After header: the time left, and at least five minutes. */
export function retryAfterSeconds(endsAt: number | null, now: number): number {
  const left = endsAt === null ? 0 : Math.ceil((endsAt - now) / 1000);
  return Math.max(300, left);
}

/**
 * The whole maintenance page as one HTML document, with its styles and its
 * countdown script inside it. `src/proxy.ts` answers every page address with
 * it, so it must not depend on any other file of the site: while the site is
 * closed nothing else is served to visitors.
 *
 * Colours are the light theme values of design/tokens/tokens.css.
 */
export function maintenancePageHtml({ endsAt, testSite }: { endsAt: number | null; testSite: boolean }): string {
  const name = testSite ? "The RightProperty365 test site" : "RightProperty365";
  const tiles = ["Days", "Hours", "Minutes", "Seconds"]
    .map((label) => `<div class="tile"><dd data-unit="${label.toLowerCase()}">--</dd><dt>${label}</dt></div>`)
    .join("");
  const timer =
    endsAt === null
      ? `<p class="soon">We will be back shortly.</p>`
      : `<dl id="timer" role="timer" aria-label="Time until the site is back">${tiles}</dl>
<p id="soon" class="soon" role="status" hidden>Almost there. We are finishing up and will be back shortly.</p>
<p class="back">We expect to be back on <time datetime="${new Date(endsAt).toISOString()}">${maintenanceEndLabel(endsAt)}</time> (Harare time).</p>
<script>
(function () {
  var end = ${endsAt};
  var timer = document.getElementById("timer");
  var soon = document.getElementById("soon");
  function two(n) { return n < 10 ? "0" + n : String(n); }
  function set(unit, text) { timer.querySelector('[data-unit="' + unit + '"]').textContent = text; }
  function tick() {
    var left = Math.max(0, Math.floor((end - Date.now()) / 1000));
    if (left === 0) { timer.hidden = true; soon.hidden = false; clearInterval(id); return; }
    set("days", String(Math.floor(left / 86400)));
    set("hours", two(Math.floor((left % 86400) / 3600)));
    set("minutes", two(Math.floor((left % 3600) / 60)));
    set("seconds", two(left % 60));
  }
  var id = setInterval(tick, 1000);
  tick();
})();
</script>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#ffffff">
<title>Under maintenance | RightProperty365</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{display:flex;align-items:center;justify-content:center;padding:4rem 1rem;background:#f8f9fc;color:#131722;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;text-align:center}
main{width:100%;max-width:42rem}
.logo{display:inline-flex;align-items:center;gap:.5rem;color:#1900ac;font-weight:700;font-size:1.5rem;letter-spacing:-.02em}
.logo svg{height:2.5rem;width:auto}
.logo b{color:#21ddba;font-weight:700}
.badge{display:flex;align-items:center;justify-content:center;width:3.5rem;height:3.5rem;margin:2.5rem auto 0;border-radius:999px;background:#f1efff;color:#1900ac}
h1{margin:1.5rem 0 0;font-size:1.875rem;line-height:1.2;letter-spacing:-.02em}
.lead{max-width:32rem;margin:.75rem auto 0;color:#4f586a;line-height:1.6}
dl{display:grid;grid-template-columns:repeat(4,1fr);gap:.5rem;margin:2rem 0 0}
.tile{display:flex;flex-direction:column;padding:1rem .25rem;border:1px solid #e6e9f0;border-radius:.75rem;background:#fff;box-shadow:0 1px 2px rgba(19,23,34,.05)}
dd{margin:0;color:#1900ac;font-size:1.875rem;font-weight:600;font-variant-numeric:tabular-nums;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
dt{margin-top:.25rem;color:#4f586a;font-size:.75rem;font-weight:500;letter-spacing:.05em;text-transform:uppercase}
.soon{margin:2rem 0 0;font-size:1.125rem;font-weight:600}
.back{margin:1.5rem 0 0;color:#4f586a;font-size:.875rem}
.back time{color:#131722;font-weight:600}
[hidden]{display:none}
@media (min-width:640px){h1{font-size:2.25rem}dl{gap:1rem}.tile{padding:1.5rem 1rem}dd{font-size:3rem}dt{font-size:.875rem}}
</style>
</head>
<body>
<main>
<div class="logo" role="img" aria-label="rightproperty365.com">
<svg viewBox="0 0 246 160" aria-hidden="true"><path d="M0 104 93 12l91 66h62l-13 21h-59L93 42 0 134Z" fill="currentColor"/><path d="M92 111h18v18H92Zm24 0h18v18h-18Zm-24 24h18v18H92Zm24 0h18v18h-18Z" fill="currentColor"/></svg>
<span aria-hidden="true">rightproperty<b>365</b>.com</span>
</div>
<div class="badge" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div>
<h1>We are under maintenance</h1>
<p class="lead">${name} is closed while we make improvements. Nothing you saved has been lost.</p>
${timer}
</main>
</body>
</html>
`;
}
