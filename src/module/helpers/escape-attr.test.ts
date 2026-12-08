import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeAttr } from "./escape-attr.ts";

test("a quote in typed text cannot end the attribute", () => {
  assert.equal(escapeAttr(`x" autofocus onfocus="alert(1)`), "x&#34; autofocus onfocus=&#34;alert(1)");
});

test("empty and numeric values print as plain text", () => {
  assert.equal(escapeAttr(undefined), "");
  assert.equal(escapeAttr(0), "0");
});
