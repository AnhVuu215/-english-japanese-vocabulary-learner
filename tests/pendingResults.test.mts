import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

// Minimal browser shims for the module under test.
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
let responses: (number | "network")[] = [];
const sentBodies: any[] = [];
(globalThis as any).fetch = async (_url: string, init: any) => {
  sentBodies.push(JSON.parse(init.body));
  const next = responses.shift() ?? 200;
  if (next === "network") throw new TypeError("Failed to fetch");
  return { ok: next >= 200 && next < 300, status: next };
};

const { queuePending, loadPending, flushPending, sendResults } = await import("../src/pendingResults");
const batch = (id: string) => [{ wordId: id, rating: "good" as const }];

beforeEach(() => { store.clear(); responses = []; sentBodies.length = 0; });

test("network failure and 5xx/429 are retryable; 4xx is rejected", async () => {
  responses = ["network", 503, 429, 400, 200];
  assert.equal(await sendResults(batch("a")), "retry");
  assert.equal(await sendResults(batch("a")), "retry");
  assert.equal(await sendResults(batch("a")), "retry");
  assert.equal(await sendResults(batch("a")), "rejected");
  assert.equal(await sendResults(batch("a")), "ok");
});

test("flush sends oldest first and keeps what is still undeliverable", async () => {
  queuePending(batch("1"));
  queuePending(batch("2"));
  queuePending(batch("3"));
  responses = [200, "network"];
  assert.equal(await flushPending(), 1);
  assert.deepEqual(loadPending().map(b => b[0].wordId), ["2", "3"]);
  assert.equal(sentBodies[0].results[0].wordId, "1");

  responses = [200, 200];
  assert.equal(await flushPending(), 2);
  assert.deepEqual(loadPending(), []);
  assert.equal(store.has("pending_study_results"), false);
});

test("a rejected batch is dropped so it cannot block the queue forever", async () => {
  queuePending(batch("bad"));
  queuePending(batch("good"));
  responses = [400, 200];
  assert.equal(await flushPending(), 1);
  assert.deepEqual(loadPending(), []);
});

test("corrupt storage is treated as empty", () => {
  store.set("pending_study_results", "{not json");
  assert.deepEqual(loadPending(), []);
});
