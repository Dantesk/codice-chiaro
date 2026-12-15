import assert from "node:assert/strict";
import { test } from "node:test";
import { mdInline, mdToHtml, safeHref } from "./markdown.ts";

test("safe destinations keep their link", () => {
  assert.match(mdInline("[docs](https://example.com/a?b=1)"), /<a href="https:\/\/example\.com\/a\?b=1">docs<\/a>/);
  assert.match(mdInline("[mail](mailto:a@example.com)"), /href="mailto:a@example.com"/);
  assert.match(mdInline("[su](#s-2)"), /href="#s-2"/);
  assert.match(mdInline("[articoli](/articles/)"), /href="\/articles\/"/);
});

test("unsafe destinations become plain text", () => {
  for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)", "data:text/html,<b>x</b>", "vbscript:x", "//evil.example/x", "\u0001javascript:alert(1)"]) {
    const html = mdInline(`[clic](${bad})`);
    assert.ok(!/<a\b/.test(html), `${JSON.stringify(bad)} → ${html}`);
    assert.match(html, /clic/);
  }
  assert.equal(safeHref("java\nscript:alert(1)"), null);
});

test("reference-style links are filtered too", () => {
  const html = mdToHtml("[clic][x]\n\n[x]: javascript:alert(1)");
  assert.ok(!/<a\b/.test(html), html);
});

test("raw HTML is dropped and images load only over https", () => {
  assert.ok(!/<script/i.test(mdToHtml("ciao <script>alert(1)</script>")));
  assert.match(mdInline("![schema](https://example.com/a.png)"), /<img src="https:\/\/example\.com\/a\.png" alt="schema">/);
  const img = mdInline('![x" onerror="alert(1)](javascript:alert(1))');
  assert.ok(!/<img/.test(img), img);
  assert.ok(!/onerror="/.test(img), img);
});
