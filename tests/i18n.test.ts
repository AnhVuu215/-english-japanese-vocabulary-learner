import { test } from "node:test";
import assert from "node:assert/strict";
import { translations, translate } from "../src/translations";

function keys(node: any, prefix = ""): string[] {
  return Object.entries(node).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
}

test("vi and en have exactly the same keys", () => {
  const vi = new Set(keys(translations.vi));
  const en = new Set(keys(translations.en));
  assert.deepEqual([...vi].filter((k) => !en.has(k)), [], "missing in en");
  assert.deepEqual([...en].filter((k) => !vi.has(k)), [], "missing in vi");
});

test("placeholders match between languages", () => {
  for (const key of keys(translations.vi)) {
    const ph = (s: string) => (s.match(/\{\w+\}/g) || []).sort().join(",");
    assert.equal(ph(translate("en", key)), ph(translate("vi", key)), key);
  }
});

test("translate fills params and falls back to the key", () => {
  assert.equal(translate("en", "nav.dailyGoal", { count: 20 }), "Daily Goal: 20 words");
  assert.equal(translate("vi", "does.not.exist"), "does.not.exist");
});
