// Study results that could not be sent (offline / server down) are kept here and retried later,
// so finishing a session without a connection never loses progress.
export type StudyResult = { wordId: string; rating: "again" | "hard" | "good" | "easy"; timeTakenMs?: number };

const KEY = "pending_study_results";

export function loadPending(): StudyResult[][] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function savePending(batches: StudyResult[][]) {
  if (batches.length) localStorage.setItem(KEY, JSON.stringify(batches));
  else localStorage.removeItem(KEY);
}

export function queuePending(results: StudyResult[]) {
  savePending([...loadPending(), results]);
}

/** Sends one batch. "retry" = network/server problem (keep it); "rejected" = server refused the data (drop it). */
export async function sendResults(results: StudyResult[]): Promise<"ok" | "retry" | "rejected"> {
  try {
    const res = await fetch("/api/study-results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ results }),
    });
    if (res.ok) return "ok";
    return res.status >= 500 || res.status === 429 ? "retry" : "rejected";
  } catch {
    return "retry";
  }
}

/** Sends queued batches oldest-first; stops at the first one that still cannot be delivered. Returns how many were sent. */
export async function flushPending(): Promise<number> {
  const batches = loadPending();
  let sent = 0;
  while (batches.length) {
    const outcome = await sendResults(batches[0]);
    if (outcome === "retry") break;
    batches.shift();
    if (outcome === "ok") sent++;
  }
  savePending(batches);
  return sent;
}
