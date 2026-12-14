import fs from "node:fs/promises";
import path from "node:path";
import type { Model } from "mongoose";
import { z } from "zod";
import Deck from "../../database/models/Deck";
import Word from "../../database/models/Word";
import StudyLog from "../../database/models/StudyLog";
import ReviewHistory from "../../database/models/ReviewHistory";
import Settings from "../../database/models/Settings";
import StudyPlan from "../../database/models/StudyPlan";
import Resource from "../../database/models/Resource";
import Notification from "../../database/models/Notification";

export const BACKUP_APP = "english-japanese-vocabulary-learner";
export const BACKUP_VERSION = 1;

// Order matters for readability only; documents keep their _id so references survive.
const COLLECTIONS: Record<string, Model<any>> = {
  decks: Deck,
  words: Word,
  studyLogs: StudyLog,
  reviewHistory: ReviewHistory,
  settings: Settings,
  studyPlans: StudyPlan,
  resources: Resource,
  notifications: Notification,
};

export type BackupData = Record<keyof typeof COLLECTIONS, any[]>;

export interface Backup {
  app: string;
  version: number;
  exportedAt: string;
  counts: Record<string, number>;
  data: BackupData;
}

export async function exportAll(): Promise<Backup> {
  const data: Record<string, any[]> = {};
  const counts: Record<string, number> = {};
  for (const [key, model] of Object.entries(COLLECTIONS)) {
    data[key] = await model.find().lean();
    counts[key] = data[key].length;
  }
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), counts, data: data as BackupData };
}

// ---------------------------------------------------------------------------
// Snapshots written to disk before destructive operations (restore, reset, delete-all).
// ---------------------------------------------------------------------------
const SNAPSHOT_DIR = path.join(process.cwd(), "backups");
const MAX_SNAPSHOTS = 10;

export async function writeSnapshot(reason: string): Promise<string> {
  await fs.mkdir(SNAPSHOT_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(SNAPSHOT_DIR, `auto-${reason}-${stamp}.json`);
  await fs.writeFile(file, JSON.stringify(await exportAll()));

  // Keep only the newest MAX_SNAPSHOTS.
  const names = (await fs.readdir(SNAPSHOT_DIR)).filter((f) => f.startsWith("auto-") && f.endsWith(".json"));
  const withTime = await Promise.all(names.map(async (f) => ({ f, t: (await fs.stat(path.join(SNAPSHOT_DIR, f))).mtimeMs })));
  withTime.sort((a, b) => b.t - a.t);
  for (const { f } of withTime.slice(MAX_SNAPSHOTS)) {
    await fs.unlink(path.join(SNAPSHOT_DIR, f)).catch(() => {});
  }
  return path.relative(process.cwd(), file);
}

// ---------------------------------------------------------------------------
// Restore
// ---------------------------------------------------------------------------
const envelope = z.object({
  app: z.literal(BACKUP_APP, { message: "File không phải bản sao lưu của ứng dụng này" }),
  version: z.number().int().max(BACKUP_VERSION, { message: "Bản sao lưu được tạo bởi phiên bản mới hơn của ứng dụng" }),
  data: z.object(
    Object.fromEntries(Object.keys(COLLECTIONS).map((k) => [k, z.array(z.record(z.string(), z.unknown())).default([])]))
  ),
});

export class BackupValidationError extends Error {
  constructor(message: string, public issues: string[] = []) {
    super(message);
  }
}

/** Validates every document against its Mongoose schema and casts it (ObjectIds, Dates). Touches nothing. */
export function prepareRestore(input: unknown): Record<string, any[]> {
  const parsed = envelope.safeParse(input);
  if (!parsed.success) {
    throw new BackupValidationError("Bản sao lưu không hợp lệ", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  }

  const prepared: Record<string, any[]> = {};
  const issues: string[] = [];
  for (const [key, model] of Object.entries(COLLECTIONS)) {
    const docs = parsed.data.data[key] as Record<string, unknown>[];
    prepared[key] = docs.map((raw, index) => {
      if (!raw._id) issues.push(`${key}[${index}]: thiếu _id`);
      const doc = new model(raw);
      const err = doc.validateSync();
      if (err) issues.push(`${key}[${index}]: ${Object.values(err.errors).map((e: any) => e.message).join("; ")}`);
      return doc.toObject({ depopulate: true, versionKey: true });
    });
  }
  if (issues.length) {
    throw new BackupValidationError(`Có ${issues.length} bản ghi không hợp lệ, chưa thay đổi dữ liệu nào`, issues.slice(0, 20));
  }
  return prepared;
}

async function replaceCollections(data: Record<string, any[]>) {
  for (const model of Object.values(COLLECTIONS)) await model.deleteMany({});
  for (const [key, model] of Object.entries(COLLECTIONS)) {
    // Raw driver insert: keeps _id, createdAt/updatedAt exactly as in the backup.
    if (data[key]?.length) await model.collection.insertMany(data[key]);
  }
}

/** Replaces all data with the backup. On failure, puts the previous data back. */
export async function restoreAll(input: unknown): Promise<{ counts: Record<string, number>; snapshot: string }> {
  const prepared = prepareRestore(input);
  const snapshot = await writeSnapshot("before-restore");
  const previous = (await exportAll()).data;

  try {
    await replaceCollections(prepared);
  } catch (err: any) {
    await replaceCollections(previous);
    throw new Error(`Khôi phục thất bại, đã hoàn tác về dữ liệu cũ: ${err.message}`);
  }
  return { counts: Object.fromEntries(Object.entries(prepared).map(([k, v]) => [k, v.length])), snapshot };
}
