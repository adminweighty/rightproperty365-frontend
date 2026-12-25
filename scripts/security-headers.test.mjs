// The site's security headers (A16). Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { contentSecurityPolicy, extraOrigins, maintenanceHeaders, originOf, securityHeaders } from "../src/lib/security-headers.ts";

const staging = { siteUrl: "https://staging.example.com", apiUrl: "https://staging-api.example.com/" };
const local = { siteUrl: "http://localhost:3000", apiUrl: "http://localhost:8080", dev: true };

const directive = (policy, name) => policy.split("; ").find((d) => d.startsWith(`${name} `) || d === name);

test("origins", () => {
  assert.equal(originOf("https://api.example.com/v1/x"), "https://api.example.com");
  assert.equal(originOf("javascript:alert(1)"), null);
  assert.equal(originOf(undefined), null);
  assert.deepEqual(extraOrigins("https://objects.example.net/ https://*.cdn.example.net 'unsafe-eval' * data:"), [
    "https://objects.example.net",
    "https://*.cdn.example.net",
  ]);
});

test("the policy names what the site uses", () => {
  const policy = contentSecurityPolicy(staging);
  assert.equal(directive(policy, "default-src"), "default-src 'self'");
  assert.equal(directive(policy, "connect-src"), "connect-src 'self' https://staging-api.example.com https://*.amazonaws.com");
  assert.equal(directive(policy, "frame-src"), "frame-src https://www.youtube-nocookie.com https://www.youtube.com");
  assert.equal(directive(policy, "img-src"), "img-src 'self' data: blob: https:");
  assert.equal(directive(policy, "worker-src"), "worker-src 'self' blob:");
  assert.equal(directive(policy, "object-src"), "object-src 'none'");
  assert.equal(directive(policy, "frame-ancestors"), "frame-ancestors 'none'");
  assert.ok(directive(policy, "upgrade-insecure-requests"));
  assert.ok(!policy.includes("'unsafe-eval'"), "no eval outside development");
  assert.ok(!/\s\*(\s|;|$)/.test(policy), "no bare wildcard");
});

test("development and a local API", () => {
  const policy = contentSecurityPolicy(local);
  assert.match(directive(policy, "script-src"), /'unsafe-eval'/);
  assert.match(directive(policy, "connect-src"), /http:\/\/localhost:8080.* ws:/);
  assert.match(directive(policy, "img-src"), /http:\/\/localhost:8080/);
  assert.equal(directive(policy, "upgrade-insecure-requests"), undefined);
});

test("another storage host is added by configuration", () => {
  const policy = contentSecurityPolicy({ ...staging, extraConnect: "https://objects.example.net" });
  assert.match(directive(policy, "connect-src"), / https:\/\/objects\.example\.net$/);
});

test("HSTS only for an https site, this host only", () => {
  const value = (options) => securityHeaders(options).find((h) => h.key === "Strict-Transport-Security")?.value;
  assert.equal(value(staging), "max-age=31536000");
  assert.equal(value(local), undefined);
  assert.equal(value({ siteUrl: "http://localhost:3000", apiUrl: "http://localhost:8080" }), undefined);
  assert.deepEqual(
    securityHeaders(staging).map((h) => h.key),
    ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Content-Security-Policy", "Strict-Transport-Security"],
  );
});

test("the maintenance page allows only what it carries", () => {
  const headers = Object.fromEntries(maintenanceHeaders("https://staging.example.com").map((h) => [h.key, h.value]));
  assert.match(headers["Content-Security-Policy"], /^default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:/);
  assert.equal(headers["Strict-Transport-Security"], "max-age=31536000");
  assert.equal(maintenanceHeaders("http://localhost:3000").some((h) => h.key === "Strict-Transport-Security"), false);
});
