// One-off, idempotent migration of the SM-ELECTRIC works archive into the main site database.
// Runs only from a trusted machine; the service key is read from the environment and never printed.
// Usage: bun scripts/portfolio-migration/migrate-to-main.ts <archive.zip> [--apply]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parseProjectArchive } from "../../src/lib/project-import-archive";
import { prepareProjectImport, executeProjectImport, createSupabaseImportStore } from "../../src/lib/project-import.server";

const [archivePath, flag] = process.argv.slice(2);
const url = process.env.MAIN_SUPABASE_URL;
const key = process.env.MAIN_SUPABASE_SERVICE_ROLE_KEY;
if (!archivePath || !url || !key) throw new Error("Нужны путь к архиву, MAIN_SUPABASE_URL и MAIN_SUPABASE_SERVICE_ROLE_KEY");
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const archive = await parseProjectArchive(new Uint8Array(readFileSync(archivePath)));
const prepared = await prepareProjectImport(supabase as never, archive);
const v = prepared.validation as Record<string, unknown>;
console.log(JSON.stringify({ errors: v.errors, warnings: v.warnings, projects: prepared.projects.map((p) => ({ slug: p.source.slug, action: p.action, id: p.row.id, images: p.images.length, videos: p.videos.length })) }, null, 1));
import { writeFileSync } from "node:fs";
if (process.env.BACKUP_OUT) writeFileSync(process.env.BACKUP_OUT, JSON.stringify(v.backup, null, 1));
if (flag === "--apply") {
  const base = createSupabaseImportStore(supabase as never);
  // The main database has an older projects/project_videos schema: adapt rows, never alter its schema.
  const store = {
    ...base,
    upsertProject: async (row: Record<string, unknown>) => { const { updated_at: _u, ...rest } = row; await base.upsertProject(rest as never); },
    upsertVideo: async (row: Record<string, unknown>) => {
      const r = row as { id: string; project_id: string; storage_path: string; mime_type: string; size_bytes: number; poster_url: string; caption: string; sort_order: number; created_at: string };
      await base.upsertVideo({ id: r.id, project_id: r.project_id, storage_path: r.storage_path, mime_type: r.mime_type, file_size: r.size_bytes, poster_url: r.poster_url, caption: r.caption, sort_order: r.sort_order, created_at: r.created_at, video_url: `/api/public/video/${r.storage_path}` } as never);
    },
  };
  const report = await executeProjectImport(store as never, prepared, (e) => { if (e.type === "progress") console.log(e.message); });
  console.log(JSON.stringify(report, null, 1));
  // Legacy work-review photo referenced by the 7 kW charger page; uploaded once, never overwritten.
  const { unzipSync } = await import("fflate");
  const files = unzipSync(new Uint8Array(readFileSync(archivePath)), { filter: (f) => f.name.endsWith("reviews/images/ev7-review-profi.jpg") });
  const photo = Object.values(files)[0];
  const target = "6415eed6-2be1-4060-8611-f2541e8e9026/ev7-review-profi.jpg";
  if (photo) {
    const exists = await supabase.storage.from("projects").info(target);
    if (exists.error) {
      const up = await supabase.storage.from("projects").upload(target, photo, { contentType: "image/jpeg", upsert: false });
      console.log(up.error ? `review photo: ${up.error.message}` : "review photo: uploaded");
    } else console.log("review photo: already present");
  }
}
