import { test } from "node:test";
import assert from "node:assert/strict";
import { isBlockedAddress, assertPublicUrl, UnsafeUrlError } from "../server/lib/security";
import { schemas } from "../server/lib/validate";

test("private, loopback, link-local and metadata addresses are blocked", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.10", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1"]) {
    assert.ok(isBlockedAddress(ip), ip);
  }
});

test("public addresses are allowed", () => {
  for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) {
    assert.ok(!isBlockedAddress(ip), ip);
  }
});

test("assertPublicUrl rejects non-http schemes, credentials and internal hosts", async () => {
  for (const url of ["file:///etc/passwd", "ftp://example.com", "http://user:pw@example.com", "http://127.0.0.1:27017", "http://[::1]/", "http://169.254.169.254/latest/meta-data", "http://localhost:3000/api/settings"]) {
    await assert.rejects(assertPublicUrl(url), UnsafeUrlError, url);
  }
});

test("settings schema strips unknown keys such as _id", () => {
  assert.deepEqual(schemas.settings.parse({ _id: "x", __v: 1, dailyGoal: 20 }), { dailyGoal: 20 });
});

test("updating a word cannot touch SRS fields", () => {
  const parsed = schemas.updateWord.parse({ definition: "x", status: "mastered", interval: 999 });
  assert.deepEqual(parsed, { definition: "x" });
});

test("study plan update does not inject a default recurrence", () => {
  assert.deepEqual(schemas.studyPlanUpdate.parse({ isCompleted: true }), { isCompleted: true });
});

test("study results reject unknown ratings and bad ids", () => {
  assert.ok(!schemas.studyResults.safeParse({ results: [{ wordId: "abc", rating: "good" }] }).success);
  assert.ok(!schemas.studyResults.safeParse({ results: [{ wordId: "0".repeat(24), rating: "bogus" }] }).success);
  assert.ok(schemas.studyResults.safeParse({ results: [{ wordId: "0".repeat(24), rating: "good", timeTakenMs: 1200 }] }).success);
});
