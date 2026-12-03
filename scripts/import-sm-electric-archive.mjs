import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { unzipSync } from "fflate";
import { createClient } from "@supabase/supabase-js";

const archivePath = process.argv[2];
if (!archivePath) throw new Error("Usage: node scripts/import-sm-electric-archive.mjs /path/SM-ELECTRIC-autonomous-data.zip");

const supabaseUrl = (process.env.FINANCE_SUPABASE_URL || process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const serviceKey = process.env.FINANCE_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) throw new Error("Missing server-side Supabase credentials");

const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const zip = unzipSync(fs.readFileSync(archivePath));
const has = (name) => Boolean(zip[name]);
const text = (name) => {
  if (!has(name)) throw new Error(`Missing archive file: ${name}`);
  return new TextDecoder().decode(zip[name]);
};
const json = (name) => JSON.parse(text(name));

const workFiles = Object.keys(zip).filter((n) => /^SM-ELECTRIC\/works\/[^/]+\/work\.json$/.test(n)).sort();
const works = workFiles.map(json);
const reviews = json("SM-ELECTRIC/reviews/reviews.json");
const legacyReviews = json("SM-ELECTRIC/reviews/legacy-reviews.json");

if (works.length !== 17) throw new Error(`Archive verification failed: expected 17 works, got ${works.length}`);
const photoCount = works.reduce((n, w) => n + (w.images?.length ?? 0), 0);
const videoCount = works.reduce((n, w) => n + (w.videos?.length ?? 0), 0);
if (photoCount !== 74 || videoCount !== 1) throw new Error(`Archive verification failed: photos=${photoCount}, videos=${videoCount}`);

const mime = (name) => ({".jpg":"image/jpeg",".jpeg":"image/jpeg",".png":"image/png",".webp":"image/webp",".mov":"video/quicktime",".mp4":"video/mp4"})[path.extname(name).toLowerCase()] || "application/octet-stream";
const publicUrl = (bucket, objectPath) => db.storage.from(bucket).getPublicUrl(objectPath).data.publicUrl;

async function ensureBucket(id) {
  const { data } = await db.storage.getBucket(id);
  if (!data) {
    const { error } = await db.storage.createBucket(id, { public: true });
    if (error && !String(error.message).toLowerCase().includes("already exists")) throw error;
  }
}
async function uploadMedia(bucket, objectPath, archiveName) {
  const body = zip[archiveName];
  if (!body) throw new Error(`Missing media: ${archiveName}`);
  const { error } = await db.storage.from(bucket).upload(objectPath, body, {
    contentType: mime(archiveName), upsert: true, cacheControl: "31536000",
  });
  if (error) throw new Error(`Upload failed ${bucket}/${objectPath}: ${error.message}`);
  return publicUrl(bucket, objectPath);
}

await ensureBucket("projects");
await ensureBucket("work-videos");

const { data: existingProjects, error: existingError } = await db.from("projects").select("id,slug");
if (existingError) throw existingError;
const existingBySlug = new Map((existingProjects ?? []).filter((p) => p.slug).map((p) => [p.slug, p.id]));

for (const w of works) {
  const projectId = existingBySlug.get(w.slug) ?? w.id;
  const row = {
    id: projectId, customer_name: w.customer_name ?? "", project_name: w.project_name ?? w.title ?? "",
    status: w.status ?? "active", created_at: w.created_at ?? new Date().toISOString(),
    title: w.title ?? "", description: w.description ?? "", location: w.location ?? "",
    work_date: w.work_date ?? null, cover_image: "", sort_order: w.sort_order ?? 0,
    is_published: w.is_published !== false, slug: w.slug ?? null, city: w.city ?? "",
    category: w.category ?? "", task: w.task ?? "", works_done: w.works_done ?? "",
    equipment: w.equipment ?? "", result_text: w.result_text ?? "", cost_text: w.cost_text ?? "",
    service_slug: w.service_slug ?? "", seo_title: w.seo_title ?? "", seo_description: w.seo_description ?? "",
    notes_text: w.notes_text ?? "", lights_text: w.lights_text ?? "", warranty_text: w.warranty_text ?? "",
  };
  const { error } = await db.from("projects").upsert(row, { onConflict: "id" });
  if (error) throw error;

  const { error: di } = await db.from("project_images").delete().eq("project_id", projectId);
  if (di) throw di;
  const { error: dv } = await db.from("project_videos").delete().eq("project_id", projectId);
  if (dv) throw dv;

  let coverUrl = "";
  for (const image of w.images ?? []) {
    const archiveName = `SM-ELECTRIC/works/${w.id}/${image.file}`;
    const objectPath = `${projectId}/${image.original_name || image.file}`;
    const imageUrl = await uploadMedia("projects", objectPath, archiveName);
    if (image.file === w.cover_image || image.sort_order === 0 || !coverUrl) coverUrl = imageUrl;
    const { error: ei } = await db.from("project_images").insert({
      id: image.id, project_id: projectId, image_url: imageUrl, storage_path: objectPath,
      caption: image.caption ?? "", alt: image.alt ?? "", sort_order: image.sort_order ?? 0,
      created_at: image.created_at ?? new Date().toISOString(),
    });
    if (ei) throw ei;
  }

  for (const video of w.videos ?? []) {
    const archiveName = `SM-ELECTRIC/works/${w.id}/${video.file}`;
    const objectPath = `${projectId}/${video.original_name || video.file}`;
    const videoUrl = await uploadMedia("work-videos", objectPath, archiveName);
    let posterUrl = "";
    if (video.poster_file) {
      posterUrl = await uploadMedia("projects", `${projectId}/${video.poster_original_name || video.poster_file}`, `SM-ELECTRIC/works/${w.id}/${video.poster_file}`);
    }
    const { error: ev } = await db.from("project_videos").insert({
      id: video.id, project_id: projectId, video_url: videoUrl, storage_path: objectPath,
      caption: video.caption ?? "", sort_order: video.sort_order ?? 0,
      created_at: video.created_at ?? new Date().toISOString(),
      mime_type: video.mime_type ?? mime(video.file), file_size: video.file_size ?? zip[archiveName].byteLength,
      duration_seconds: video.duration_seconds ?? null, poster_url: posterUrl,
    });
    if (ev) throw ev;
  }
  if (coverUrl) {
    const { error } = await db.from("projects").update({ cover_image: coverUrl }).eq("id", projectId);
    if (error) throw error;
  }
}

for (const r of reviews) {
  const { error } = await db.from("client_reviews").upsert({
    id: r.id, name: r.name, location: r.location ?? "", rating: r.rating, text: r.text,
    photo_path: r.source_photo_storage_path ?? "", status: r.status ?? "published",
    consent: r.consent ?? false, ip_hash: r.ip_hash ?? "", published_at: r.published_at ?? null,
    created_at: r.created_at, updated_at: r.updated_at,
  }, { onConflict: "id" });
  if (error) throw error;
}
for (const r of legacyReviews) {
  const { error } = await db.from("reviews").upsert({
    id: r.id, name: r.name, role: r.role ?? "", text: r.text,
    created_at: r.created_at, sort_order: r.sort_order ?? 0, updated_at: r.updated_at,
  }, { onConflict: "id" });
  if (error) throw error;
}
if (has("SM-ELECTRIC/reviews/images/ev7-review-profi.jpg")) {
  await uploadMedia("projects", "reviews/ev7-review-profi.jpg", "SM-ELECTRIC/reviews/images/ev7-review-profi.jpg");
}

const checks = await Promise.all([
  db.from("projects").select("*", { count: "exact", head: true }).eq("is_published", true),
  db.from("project_images").select("*", { count: "exact", head: true }),
  db.from("project_videos").select("*", { count: "exact", head: true }),
  db.from("client_reviews").select("*", { count: "exact", head: true }),
  db.from("reviews").select("*", { count: "exact", head: true }),
]);
for (const c of checks) if (c.error) throw c.error;

console.log(JSON.stringify({
  status:"ok", importedWorks:works.length, importedPhotos:photoCount, importedVideos:videoCount,
  importedMainReviews:reviews.length, importedLegacyReviews:legacyReviews.length,
  publishedProjectsAfterImport:checks[0].count, projectImagesAfterImport:checks[1].count,
  projectVideosAfterImport:checks[2].count, clientReviewsAfterImport:checks[3].count, legacyReviewsAfterImport:checks[4].count
}, null, 2));