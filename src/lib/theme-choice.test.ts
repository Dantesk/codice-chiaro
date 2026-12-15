import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveTheme, toggledOverride } from "./theme-choice.ts";

test("without an override the system theme wins", () => {
  assert.equal(effectiveTheme(undefined, true), "dark");
  assert.equal(effectiveTheme(undefined, false), "light");
  assert.equal(effectiveTheme("bogus", true), "dark");
});

test("an override wins over the system theme", () => {
  assert.equal(effectiveTheme("light", true), "light");
  assert.equal(effectiveTheme("dark", false), "dark");
});

test("toggling away from the system theme sets an override", () => {
  assert.equal(toggledOverride("light", false), "dark");
  assert.equal(toggledOverride("dark", true), "light");
});

test("toggling back to the system theme drops the override", () => {
  assert.equal(toggledOverride("dark", false), null);
  assert.equal(toggledOverride("light", true), null);
});
