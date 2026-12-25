// The site's language and the language switch (BR-020). Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chosenLanguage,
  languageCookie,
  languageHeader,
  languageLabel,
  pageLanguage,
  switchLanguages,
} from "../src/lib/languages.ts";

const en = { code: "en", name: "English", native_name: "English" };
const sn = { code: "sn", name: "Shona", native_name: "ChiShona" };

test("the page language is the API's default, English when it cannot say", () => {
  assert.equal(pageLanguage({ default: "en", languages: [en] }), "en");
  assert.equal(pageLanguage({ default: "sn", languages: [en, sn] }), "sn");
  assert.equal(pageLanguage({ default: "xx", languages: [en] }), "en");
  assert.equal(pageLanguage({ default: '"><script>', languages: [en] }), "en");
  assert.equal(pageLanguage(null), "en");
});

test("a switch only with more than one language", () => {
  assert.deepEqual(switchLanguages({ default: "en", languages: [en] }), []);
  assert.deepEqual(switchLanguages({ default: "en", languages: [en, en] }), []);
  assert.deepEqual(switchLanguages({ default: "en", languages: [en, sn] }).map((l) => l.code), ["en", "sn"]);
  assert.deepEqual(switchLanguages(undefined), []);
});

test("the kept choice", () => {
  assert.equal(chosenLanguage("a=1; rp_lang=sn", [en, sn]), "sn");
  assert.equal(chosenLanguage("rp_lang=fr", [en, sn]), null);
  assert.equal(chosenLanguage("", [en, sn]), null);
  assert.equal(languageHeader("rp_lang=sn; b=2"), "sn");
  assert.equal(languageHeader("rp_lang=not a tag"), null);
  assert.equal(languageHeader("b=2"), null);
  assert.equal(languageCookie("sn", true), "rp_lang=sn; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  assert.equal(languageLabel(sn), "ChiShona (Shona)");
  assert.equal(languageLabel(en), "English");
});
