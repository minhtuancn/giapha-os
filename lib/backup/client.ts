// Builds and reads backup files in the browser. Pictures travel one by one, so
// neither the server nor a proxy ever holds the whole archive.

import { customFetch } from "@/utils/api/fetch";
import type { Comparison } from "./compare";
import { BACKUP_TABLES, FILE_PREFIX } from "./tables";

type Row = Record<string, unknown>;
type Payload = { persons: Row[]; relationships: Row[] } & Record<string, unknown>;
type Progress = (done: number, total: number) => void;

export type BackupFormat = "full" | "json" | "gedcom" | "csv";

const CSV_KEYS = ["persons", "relationships", ...BACKUP_TABLES.map(({ key }) => key).filter((key) => key !== "persons")];
const PARALLEL = 4;

/** Every stored file the backup mentions, once. */
export function listFiles(backup: Record<string, unknown>): string[] {
  const files = new Set<string>();
  for (const { key, file, files: list } of BACKUP_TABLES) {
    if (!(file || list) || !Array.isArray(backup[key])) continue;
    for (const row of backup[key] as Row[]) {
      for (const value of [file && row[file], ...(list && Array.isArray(row[list]) ? row[list] : [])]) {
        if (typeof value === "string" && value.startsWith(FILE_PREFIX)) files.add(value);
      }
    }
  }
  return [...files];
}

const zipPath = (file: string) => `files/${file.slice(FILE_PREFIX.length)}`;
const fileUrl = (file: string) => `/api/v1/backup/files?file=${encodeURIComponent(file)}`;

/** Waits out the rate limit, which a family with many pictures will reach. */
async function patientFetch(url: string, init?: RequestInit): Promise<Response> {
  for (;;) {
    const response = await customFetch(url, init);
    if (response.status !== 429) return response;
    const seconds = Number(response.headers.get("Retry-After")) || 10;
    await new Promise((resolve) => setTimeout(resolve, Math.min(seconds, 60) * 1000));
  }
}

/** Runs `work` over the files a few at a time; returns how many failed. */
async function eachFile(files: string[], onProgress: Progress | undefined, work: (file: string) => Promise<boolean>): Promise<number> {
  const queue = [...files];
  let done = 0;
  let failed = 0;
  const worker = async () => {
    for (let file = queue.pop(); file; file = queue.pop()) {
      const ok = await work(file).catch(() => false);
      if (!ok) failed += 1;
      onProgress?.(++done, files.length);
    }
  };
  onProgress?.(0, files.length);
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return failed;
}

async function readError(response: Response): Promise<Error> {
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return new Error(body?.error ?? `HTTP ${response.status}`);
}

/** Returns the file to save, and how many pictures could not be read. */
export async function createBackup(format: BackupFormat, rootId?: string | null, onProgress?: Progress): Promise<{ blob: Blob; extension: string; missing: number }> {
  const response = await customFetch(`/api/v1/backup${rootId ? `?rootId=${encodeURIComponent(rootId)}` : ""}`);
  if (!response.ok) throw await readError(response);
  const backup = (await response.json()) as Payload;

  if (format === "json") {
    return { blob: new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }), extension: "json", missing: 0 };
  }
  if (format === "gedcom") {
    const { exportToGedcom } = await import("@/utils/gedcom");
    const content = exportToGedcom(backup as unknown as Parameters<typeof exportToGedcom>[0]);
    return { blob: new Blob([content], { type: "text/plain" }), extension: "ged", missing: 0 };
  }

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  if (format === "csv") {
    const { default: Papa } = await import("papaparse");
    for (const key of CSV_KEYS) {
      const rows = backup[key] as Row[] | undefined;
      if (!rows?.length && key !== "relationships") continue;
      // Lists and histories go in as JSON; Papa would write "[object Object]".
      const flat = (rows ?? []).map((row) =>
        Object.fromEntries(Object.entries(row).map(([column, value]) => [column, value && typeof value === "object" ? JSON.stringify(value) : value])),
      );
      zip.file(`${key}.csv`, `\ufeff${Papa.unparse(flat)}`);
    }
    return { blob: await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), extension: "csv.zip", missing: 0 };
  }

  zip.file("backup.json", JSON.stringify(backup), { compression: "DEFLATE" });
  const missing = await eachFile(listFiles(backup), onProgress, async (file) => {
    const picture = await patientFetch(fileUrl(file));
    if (!picture.ok) return false;
    zip.file(zipPath(file), await picture.arrayBuffer());
    return true;
  });
  return { blob: await zip.generateAsync({ type: "blob" }), extension: "zip", missing };
}

/** A backup taken apart in the browser, ready to be compared and restored. */
export interface BackupFile {
  payload: Payload;
  pictures?: (file: string) => Promise<ArrayBuffer> | undefined;
}

/** Reads a file made by any version of the app; null when its contents are not a backup. */
export async function readBackupFile(file: File): Promise<BackupFile | null> {
  const name = file.name.toLowerCase();
  let payload: Payload;
  let pictures: BackupFile["pictures"];

  if (name.endsWith(".ged")) {
    const { parseGedcom } = await import("@/utils/gedcom");
    payload = parseGedcom(await file.text()) as unknown as Payload;
  } else if (name.endsWith(".zip")) {
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(file);
    const json = zip.file("backup.json");
    if (json) {
      payload = JSON.parse(await json.async("text"));
      pictures = (entry) => zip.file(zipPath(entry))?.async("arraybuffer");
    } else {
      const { default: Papa } = await import("papaparse");
      const read = async (key: string) => {
        const text = await zip.file(`${key}.csv`)?.async("text");
        return text === undefined ? undefined : Papa.parse<Row>(text.replace(/^\ufeff/, ""), { header: true, skipEmptyLines: true }).data;
      };
      payload = Object.fromEntries(await Promise.all(CSV_KEYS.map(async (key) => [key, await read(key)]))) as Payload;
    }
  } else {
    payload = JSON.parse(await file.text());
  }
  if (!Array.isArray(payload?.persons) || !Array.isArray(payload.relationships)) return null;
  return { payload, pictures };
}

async function send<T>(url: string, payload: Payload): Promise<T> {
  const response = await customFetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!response.ok) throw await readError(response);
  return response.json() as Promise<T>;
}

/** What restoring it would change. Changes nothing. */
export const checkBackup = async ({ payload }: BackupFile): Promise<Comparison> => (await send<{ comparison: Comparison }>("/api/v1/backup?check=1", payload)).comparison;

/** Puts the backup in the place of what the family has now. */
export async function restoreBackupFile({ payload, pictures }: BackupFile, onProgress?: Progress): Promise<{ restored: Record<string, number>; missing: number }> {
  const { restored } = await send<{ restored: Record<string, number> }>("/api/v1/backup", payload);

  const missing = pictures
    ? await eachFile(listFiles(payload), onProgress, async (entry) => {
        const body = await pictures(entry);
        return body ? (await patientFetch(fileUrl(entry), { method: "PUT", body })).ok : false;
      })
    : 0;
  return { restored, missing };
}
