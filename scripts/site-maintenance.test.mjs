// Checks site maintenance mode: when it is on and what the countdown shows. Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  countdownParts,
  maintenanceEndLabel,
  maintenanceEndsAt,
  maintenancePageHtml,
  retryAfterSeconds,
  siteUnderMaintenance,
} from "../src/lib/site-maintenance.ts";

const end = Date.parse("2027-01-04T08:00:00+02:00");

test("maintenance is on only while a value is set", () => {
  assert.equal(siteUnderMaintenance(undefined), false);
  assert.equal(siteUnderMaintenance(""), false);
  assert.equal(siteUnderMaintenance("   "), false);
  assert.equal(siteUnderMaintenance("2027-01-04T08:00:00+02:00"), true);
  // A value that is not a date still closes the site; it only has no countdown.
  assert.equal(siteUnderMaintenance("yes"), true);
});

test("the end time is read from the value, or missing when it is not a date", () => {
  assert.equal(maintenanceEndsAt("2027-01-04T08:00:00+02:00"), end);
  assert.equal(maintenanceEndsAt(" 2027-01-04T06:00:00Z "), end);
  assert.equal(maintenanceEndsAt("yes"), null);
  assert.equal(maintenanceEndsAt(""), null);
  assert.equal(maintenanceEndsAt(undefined), null);
});

test("the countdown splits the time left and stops at zero", () => {
  const left = (1 * 86400 + 2 * 3600 + 3 * 60 + 4) * 1000;
  assert.deepEqual(countdownParts(end, end - left), { days: 1, hours: 2, minutes: 3, seconds: 4, done: false });
  assert.deepEqual(countdownParts(end, end - 999), { days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
  assert.deepEqual(countdownParts(end, end), { days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
  assert.deepEqual(countdownParts(end, end + 86400000), { days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
});

test("the end time is written in Harare time", () => {
  assert.equal(maintenanceEndLabel(end), "Monday 4 January 2027 at 08:00");
});

test("Retry-After is the time left and never under five minutes", () => {
  assert.equal(retryAfterSeconds(end, end - 3600000), 3600);
  assert.equal(retryAfterSeconds(end, end - 1000), 300);
  assert.equal(retryAfterSeconds(end, end + 5000), 300);
  assert.equal(retryAfterSeconds(null, end), 300);
});

test("the maintenance page stands alone and counts down to the end time", () => {
  const html = maintenancePageHtml({ endsAt: end, testSite: true });
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /We are under maintenance/);
  assert.match(html, /The RightProperty365 test site is closed/);
  assert.match(html, /Monday 4 January 2027 at 08:00<\/time> \(Harare time\)/);
  assert.ok(html.includes("var end = " + end + ";"));
  assert.match(html, /noindex, nofollow/);
  // Nothing of the site is loaded: no build files, no stylesheets, no API.
  assert.doesNotMatch(html, /_next\/|<link rel="stylesheet"|https?:\/\//);
});

test("without a readable end time the page has no countdown", () => {
  const html = maintenancePageHtml({ endsAt: null, testSite: false });
  assert.match(html, /RightProperty365 is closed/);
  assert.match(html, /We will be back shortly\./);
  assert.doesNotMatch(html, /<script>|id="timer"/);
});
