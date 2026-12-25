// Checks the dialing codes and how a typed phone number becomes an international one. Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dialCodeOf, dialCountries, flagEmoji, toE164 } from "../src/lib/dial-codes.ts";

test("every country is listed once, with a name, a code of digits and a flag", () => {
  const countries = dialCountries();
  assert.ok(countries.length > 230);
  assert.equal(new Set(countries.map((c) => c.iso)).size, countries.length);
  for (const c of countries) {
    assert.match(c.iso, /^[A-Z]{2}$/);
    assert.match(c.dial, /^[1-9]\d{0,3}$/);
    assert.ok(c.name.length > 1, c.iso);
    assert.equal([...c.flag].length, 2);
  }
  assert.equal(dialCodeOf("ZW"), "263");
  assert.equal(dialCodeOf("za"), "27");
  assert.equal(dialCodeOf("GB"), "44");
  assert.equal(countries.find((c) => c.iso === "ZW").name, "Zimbabwe");
  assert.equal(flagEmoji("ZW"), "\u{1F1FF}\u{1F1FC}");
});

test("the country's code goes in front and the national 0 is dropped", () => {
  assert.equal(toE164("ZW", "0772 123 456"), "+263772123456");
  assert.equal(toE164("ZW", "772-123-456"), "+263772123456");
  assert.equal(toE164("GB", "(020) 7946 0958"), "+442079460958");
  assert.equal(toE164("ZA", "082 123 4567"), "+27821234567");
  assert.equal(toE164("IT", "06 1234 5678"), "+390612345678");
  assert.equal(toE164("ZW", ""), "");
  assert.equal(toE164("ZW", "  "), "");
});

test("a number typed with its own code is sent as typed", () => {
  assert.equal(toE164("ZW", "+44 20 7946 0958"), "+442079460958");
  assert.equal(toE164("ZW", "0044 20 7946 0958"), "+442079460958");
});

test("North American numbers are not given their area code twice", () => {
  assert.equal(toE164("US", "(212) 555-0100"), "+12125550100");
  assert.equal(toE164("US", "1 212 555 0100"), "+12125550100");
  assert.equal(toE164("JM", "876 555 0100"), "+18765550100");
  assert.equal(toE164("JM", "555 0100"), "+18765550100");
});
