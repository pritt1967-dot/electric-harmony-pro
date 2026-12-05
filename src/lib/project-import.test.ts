import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { strToU8, zipSync } from "fflate";

import { ArchiveValidationError, parseProjectArchive } from "./project-import-archive";
import {
  assertProjectImportAdminRole,
  buildImportPlan,
  executeProjectImport,
  LEGACY_GROUNDING_SLUG,
  matchingSlugs,
  ORIGINAL_GROUNDING_SLUG,
  type CurrentProjectData,
  type ImportStore,
} from "./project-import.server";

const WORK_ID = "11111111-1111-4111-8111-111111111111";
const IMAGE_ID = "22222222-2222-4222-8222-222222222222";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const ROOT = "SM-ELECTRIC/";
const IMAGE_FILE = `works/${WORK_ID}/images/001.jpg`;

function fixtureFiles(): Record<string, Uint8Array> {
  const image = {
    id: IMAGE_ID,
    project_id: WORK_ID,
    image_url: IMAGE_FILE,
    source_bucket: "projects",
    source_storage_path: `${WORK_ID}/original.jpg`,
    original_name: "original.jpg",
    file: IMAGE_FILE,
    caption: "Подпись",
    alt: "Альт",
    sort_order: 1,
    created_at: "2026-01-01T00:00:00+00:00",
  };
  const work = {
    id: WORK_ID,
    slug: ORIGINAL_GROUNDING_SLUG,
    title: "Реальный объект",
    description: "Описание",
    location: "Москва",
    work_date: null,
    cover_image: IMAGE_FILE,
    sort_order: 4,
    is_published: true,
    created_at: "2026-01-01T00:00:00+00:00",
    updated_at: "2026-01-01T00:00:00+00:00",
    city: "Москва",
    category: "Электромонтаж",
    task: "Задача",
    works_done: "Работы",
    equipment: "Оборудование",
    result_text: "Результат",
    cost_text: "Стоимость",
    service_slug: "elektromontazh",
    seo_title: "SEO",
    seo_description: "SEO description",
    customer_name: "",
    lights_text: "",
    warranty_text: "",
    notes_text: "",
    images: [image],
    videos: [],
  };
  const files: Record<string, Uint8Array> = {
    [`${ROOT}works.json`]: strToU8(JSON.stringify([work])),
    [`${ROOT}works/${WORK_ID}/work.json`]: strToU8(JSON.stringify(work)),
    [`${ROOT}${IMAGE_FILE}`]: JPEG,
    [`${ROOT}reviews/reviews.json`]: strToU8("[]"),
    [`${ROOT}reviews/images/ev7-review-profi.jpg`]: JPEG,
  };
  const checksums = Object.entries(files).map(([name, bytes]) => {
    const hash = createHash("sha256").update(bytes).digest("hex");
    return `${hash}  ${name.slice(ROOT.length)}`;
  }).join("\n");
  files[`${ROOT}CHECKSUMS.txt`] = strToU8(`${checksums}\n`);
  return files;
}

async function fixture() {
  return parseProjectArchive(zipSync(fixtureFiles()));
}

test("actual archive format validates CHECKSUMS.txt without requiring FILE-MANIFEST.json", async () => {
  const archive = await fixture();
  assert.equal(archive.works.length, 1);
  assert.equal(archive.works[0]?.images.length, 1);
  assert.equal(archive.works[0]?.videos.length, 0);
  assert.equal(archive.checksumsVerified, 5);
  assert.equal(archive.files[`${ROOT}FILE-MANIFEST.json`], undefined);
  assert.equal(archive.works.some((work) => work.slug.includes("review")), false);
});

test("a changed media byte is rejected before import planning", async () => {
  const files = fixtureFiles();
  files[`${ROOT}${IMAGE_FILE}`] = new Uint8Array([0xff, 0xd8, 0xff, 0x00]);
  await assert.rejects(() => parseProjectArchive(zipSync(files)), (error: unknown) => {
    assert.ok(error instanceof ArchiveValidationError);
    assert.match(error.message, /Контрольная сумма/);
    return true;
  });
});

test("unlisted files and unsafe ZIP paths are rejected", async () => {
  const files = fixtureFiles();
  files[`${ROOT}unexpected.txt`] = strToU8("unexpected");
  await assert.rejects(() => parseProjectArchive(zipSync(files)), /CHECKSUMS/);
  await assert.rejects(() => parseProjectArchive(zipSync({ "../escape": strToU8("bad") })), /небезопасный путь/);
});

test("a signed-in user without the admin role is forbidden", () => {
  assert.throws(() => assertProjectImportAdminRole(false), /FORBIDDEN/);
  assert.doesNotThrow(() => assertProjectImportAdminRole(true));
});

test("legacy and original grounding slugs match in both directions", () => {
  assert.deepEqual(matchingSlugs(LEGACY_GROUNDING_SLUG), [LEGACY_GROUNDING_SLUG, ORIGINAL_GROUNDING_SLUG]);
  assert.deepEqual(matchingSlugs(ORIGINAL_GROUNDING_SLUG), [ORIGINAL_GROUNDING_SLUG, LEGACY_GROUNDING_SLUG]);
  assert.deepEqual(matchingSlugs("drugoj-obekt"), ["drugoj-obekt"]);
});

test("slug alias keeps the existing project UUID and public image URL", async () => {
  const archive = await fixture();
  const existingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const project = {
    id: existingId, slug: LEGACY_GROUNDING_SLUG, title: "Старое", description: "", location: "", work_date: null,
    cover_image: "/api/public/photo/custom.jpg", sort_order: 4, is_published: true,
    created_at: "2025-01-01T00:00:00+00:00", updated_at: "2025-01-01T00:00:00+00:00", city: "", category: "",
    task: "", works_done: "", equipment: "", result_text: "", cost_text: "", service_slug: "", seo_title: "",
    seo_description: "", customer_name: "", lights_text: "", warranty_text: "", notes_text: "",
  };
  const image = {
    id: IMAGE_ID, project_id: existingId, image_url: "/api/public/photo/custom.jpg", storage_path: `${existingId}/custom.jpg`,
    caption: "", alt: "", sort_order: 1, created_at: "2025-01-01T00:00:00+00:00",
  };
  const prepared = await buildImportPlan(archive, { projects: [project], images: [image], videos: [] }, "2026-12-04T00:00:00Z");
  assert.deepEqual(prepared.validation.errors, []);
  assert.equal(prepared.validation.projects[0]?.matched_by, "slug-alias");
  assert.equal(prepared.projects[0]?.targetId, existingId);
  assert.equal(prepared.projects[0]?.row.slug, ORIGINAL_GROUNDING_SLUG);
  assert.equal(prepared.projects[0]?.images[0]?.row.image_url, "/api/public/photo/custom.jpg");
  assert.equal(prepared.validation.backup.projects[0], project);
});

class MemoryStore implements ImportStore {
  files = new Map<string, Uint8Array>();
  projects = new Map<string, unknown>();
  images = new Map<string, unknown>();
  videos = new Map<string, unknown>();
  uploads = 0;

  async download(bucket: "projects" | "work-videos", path: string) {
    return this.files.get(`${bucket}/${path}`) ?? null;
  }
  async upload(bucket: "projects" | "work-videos", path: string, bytes: Uint8Array) {
    const key = `${bucket}/${path}`;
    if (this.files.has(key)) throw new Error("duplicate upload");
    this.uploads += 1;
    this.files.set(key, new Uint8Array(bytes));
  }
  async upsertProject(row: Parameters<ImportStore["upsertProject"]>[0]) { this.projects.set(String(row.id), row); }
  async upsertImage(row: Parameters<ImportStore["upsertImage"]>[0]) { this.images.set(String(row.id), row); }
  async upsertVideo(row: Parameters<ImportStore["upsertVideo"]>[0]) { this.videos.set(String(row.id), row); }
}

test("repeat import verifies and reuses identical files without duplicate rows or uploads", async () => {
  const archive = await fixture();
  const store = new MemoryStore();
  const first = await buildImportPlan(archive, { projects: [], images: [], videos: [] });
  const events: string[] = [];
  const firstReport = await executeProjectImport(store, first, (event) => events.push(event.type));
  assert.equal(firstReport.projects_created, 1);
  assert.equal(firstReport.files_uploaded, 1);
  assert.equal(store.projects.size, 1);
  assert.equal(store.images.size, 1);
  assert.ok(events.includes("backup"));

  const current: CurrentProjectData = {
    projects: [first.projects[0]!.row as CurrentProjectData["projects"][number]],
    images: [first.projects[0]!.images[0]!.row as CurrentProjectData["images"][number]],
    videos: [],
  };
  const second = await buildImportPlan(archive, current);
  const secondReport = await executeProjectImport(store, second, () => {});
  assert.equal(secondReport.projects_updated, 1);
  assert.equal(secondReport.files_uploaded, 0);
  assert.equal(secondReport.files_reused, 1);
  assert.equal(store.uploads, 1);
  assert.equal(store.projects.size, 1);
  assert.equal(store.images.size, 1);
});

test("an occupied path with different bytes is never overwritten and no project row is written", async () => {
  const archive = await fixture();
  const prepared = await buildImportPlan(archive, { projects: [], images: [], videos: [] });
  const store = new MemoryStore();
  const path = prepared.projects[0]!.images[0]!.storagePath;
  store.files.set(`projects/${path}`, new Uint8Array([0xff, 0xd8, 0xff, 1]));
  const report = await executeProjectImport(store, prepared, () => {});
  assert.equal(report.projects_failed, 1);
  assert.match(report.errors[0] ?? "", /не был перезаписан/);
  assert.equal(store.projects.size, 0);
  assert.deepEqual(store.files.get(`projects/${path}`), new Uint8Array([0xff, 0xd8, 0xff, 1]));
});

test("validation errors block every write", async () => {
  const archive = await fixture();
  const prepared = await buildImportPlan(archive, { projects: [], images: [], videos: [] });
  prepared.validation.errors.push("test error");
  const store = new MemoryStore();
  await assert.rejects(() => executeProjectImport(store, prepared, () => {}), /Импорт запрещён/);
  assert.equal(store.uploads, 0);
  assert.equal(store.projects.size, 0);
});
