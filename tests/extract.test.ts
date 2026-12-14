import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeExtracted, buildExtractionPrompt, isQuotaError } from "../server/lib/extract";
import { schemas } from "../server/lib/validate";

test("normalizeExtracted trims, uppercases level, drops empty and duplicate words", () => {
  const out = normalizeExtracted([
    { word: " 勉強 ", reading: "べんきょう (benkyou)", definition: " học tập ", level: "n5", partOfSpeech: "Danh từ", context: "毎日勉強します。", contextTranslation: "Tôi học mỗi ngày." },
    { word: "勉強", definition: "dup" },
    { word: "", definition: "no word" },
    { word: "Vivid", definition: "" },
    { word: "vivid", definition: "sống động", level: "b2" },
    { word: "VIVID", definition: "dup case" },
  ]);
  assert.deepEqual(out.map(w => [w.word, w.definition, w.level]), [["勉強", "học tập", "N5"], ["vivid", "sống động", "B2"]]);
  assert.equal(out[1].reading, ""); // missing fields become empty strings
});

test("normalizeExtracted tolerates non-array input", () => {
  assert.deepEqual(normalizeExtracted(undefined), []);
  assert.deepEqual(normalizeExtracted({ words: [] }), []);
});

test("prompts ask for JLPT + furigana for Japanese and CEFR + IPA for English", () => {
  const ja = buildExtractionPrompt("japanese", 10, "file");
  assert.match(ja, /JLPT/);
  assert.match(ja, /hiragana/);
  assert.match(ja, /up to 10/);
  const en = buildExtractionPrompt("english", 5, "page");
  assert.match(en, /CEFR/);
  assert.match(en, /IPA/);
  assert.doesNotMatch(en, /JLPT/);
});

test("smart import options default to English / 10 words and are bounded", () => {
  assert.deepEqual(schemas.smartImportUrl.parse({ url: "https://example.com" }), { url: "https://example.com", language: "english", maxWords: 10 });
  assert.ok(!schemas.smartImportUrl.safeParse({ url: "https://example.com", maxWords: 500 }).success);
  assert.ok(!schemas.smartImportUrl.safeParse({ url: "https://example.com", language: "french" }).success);
});

test("quota errors are recognised", () => {
  assert.ok(isQuotaError(new Error("got status: 429 Too Many Requests")));
  assert.ok(isQuotaError(new Error("RESOURCE_EXHAUSTED")));
  assert.ok(!isQuotaError(new Error("timeout after 4290ms")));
});

test("withRetry retries overloaded errors, then succeeds", async () => {
  const { withRetry } = await import("../server/lib/extract");
  let calls = 0;
  const result = await withRetry(async () => {
    calls++;
    if (calls < 3) throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
    return "ok";
  }, [1, 1]);
  assert.equal(result, "ok");
  assert.equal(calls, 3);
});

test("withRetry does not retry other errors", async () => {
  const { withRetry } = await import("../server/lib/extract");
  let calls = 0;
  await assert.rejects(withRetry(async () => { calls++; throw new Error("400 bad request"); }, [1, 1]));
  assert.equal(calls, 1);
});

test("describeAiError hides provider details", async () => {
  const { describeAiError } = await import("../server/lib/extract");
  assert.equal(describeAiError(new Error('ApiError: {"code":503}')).status, 503);
  assert.equal(describeAiError(new Error("429")).status, 429);
  assert.doesNotMatch(describeAiError(new Error("secret internals")).message, /secret/);
});
