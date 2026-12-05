import { strFromU8, unzipSync } from "fflate";
import { z } from "zod";

export const MAX_PROJECT_ARCHIVE_BYTES = 120 * 1024 * 1024;
const MAX_ARCHIVE_FILES = 512;
const MAX_UNCOMPRESSED_BYTES = 200 * 1024 * 1024;
const MAX_SINGLE_FILE_BYTES = 100 * 1024 * 1024;
const MAX_JSON_BYTES = 5 * 1024 * 1024;
const UUID = z.string().uuid();
const TEXT = z.string().max(200_000);
const SHORT_TEXT = z.string().max(2_000);
const DATE_TIME = z.string().datetime({ offset: true });

const imageSchema = z.object({
  id: UUID,
  project_id: UUID,
  image_url: z.string().max(2_000),
  source_bucket: z.literal("projects"),
  source_storage_path: z.string().min(1).max(1_000),
  original_name: z.string().max(500).optional(),
  file: z.string().min(1).max(1_000),
  caption: TEXT,
  alt: SHORT_TEXT,
  sort_order: z.number().int().min(-1_000_000).max(1_000_000),
  created_at: DATE_TIME,
}).passthrough();

const videoSchema = z.object({
  id: UUID,
  project_id: UUID,
  source_bucket: z.literal("work-videos"),
  source_storage_path: z.string().min(1).max(1_000),
  source_poster_storage_path: z.string().max(1_000).optional().default(""),
  original_name: z.string().max(500).optional(),
  file: z.string().min(1).max(1_000),
  poster_file: z.string().max(1_000).optional().default(""),
  file_name: z.string().max(500),
  mime_type: z.enum(["video/mp4", "video/webm", "video/quicktime"]),
  size_bytes: z.number().int().positive().max(MAX_SINGLE_FILE_BYTES),
  poster_url: z.string().max(2_000).optional().default(""),
  caption: TEXT,
  sort_order: z.number().int().min(-1_000_000).max(1_000_000),
  created_at: DATE_TIME,
}).passthrough();

const workSchema = z.object({
  id: UUID,
  slug: z.string().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1).max(500),
  description: TEXT,
  location: SHORT_TEXT,
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  cover_image: z.string().max(2_000).nullable(),
  sort_order: z.number().int().min(-1_000_000).max(1_000_000),
  is_published: z.boolean(),
  created_at: DATE_TIME,
  updated_at: DATE_TIME,
  city: SHORT_TEXT,
  category: SHORT_TEXT,
  task: TEXT,
  works_done: TEXT,
  equipment: TEXT,
  result_text: TEXT,
  cost_text: TEXT,
  service_slug: z.string().max(500),
  seo_title: SHORT_TEXT,
  seo_description: SHORT_TEXT,
  customer_name: SHORT_TEXT,
  lights_text: TEXT,
  warranty_text: TEXT,
  notes_text: TEXT,
  source_cover_storage_path: z.string().max(1_000).optional().default(""),
  images: z.array(imageSchema).max(500),
  videos: z.array(videoSchema).max(20),
}).passthrough();

const worksSchema = z.array(workSchema).min(1).max(100);

export type ArchiveImage = z.infer<typeof imageSchema>;
export type ArchiveVideo = z.infer<typeof videoSchema>;
export type ArchiveWork = z.infer<typeof workSchema>;

export type ParsedProjectArchive = {
  root: string;
  sha256: string;
  checksumsVerified: number;
  works: ArchiveWork[];
  files: Record<string, Uint8Array>;
  warnings: string[];
};

export class ArchiveValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ArchiveValidationError";
  }
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safePath(path: string): string {
  if (!path || path.includes("\\") || path.includes("\0") || path.startsWith("/")) {
    throw new ArchiveValidationError("Архив содержит небезопасный путь файла");
  }
  const parts = path.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) {
    throw new ArchiveValidationError("Архив содержит небезопасный путь файла");
  }
  return parts.join("/");
}

function parseJson(bytes: Uint8Array, label: string): unknown {
  if (bytes.byteLength > MAX_JSON_BYTES) throw new ArchiveValidationError(`${label} слишком большой`);
  try {
    return JSON.parse(strFromU8(bytes));
  } catch {
    throw new ArchiveValidationError(`${label} содержит некорректный JSON`);
  }
}

function zodMessage(error: z.ZodError): string {
  return error.issues.slice(0, 8).map((issue) => `${issue.path.join(".") || "архив"}: ${issue.message}`).join("; ");
}

function has(bytes: Uint8Array, values: number[], offset = 0): boolean {
  return values.every((value, index) => bytes[offset + index] === value);
}

export function imageMime(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (has(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (has(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (has(bytes, [0x52, 0x49, 0x46, 0x46]) && has(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

function checkVideoSignature(bytes: Uint8Array, mime: ArchiveVideo["mime_type"]): boolean {
  if (mime === "video/webm") return has(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
  return has(bytes, [0x66, 0x74, 0x79, 0x70], 4);
}

function requiredFile(files: Record<string, Uint8Array>, path: string): Uint8Array {
  const bytes = files[path];
  if (!bytes) throw new ArchiveValidationError(`В архиве отсутствует файл: ${path}`);
  return bytes;
}

/** Reads and authenticates the actual SM-ELECTRIC export format without writing anywhere. */
export async function parseProjectArchive(input: Uint8Array): Promise<ParsedProjectArchive> {
  if (input.byteLength === 0) throw new ArchiveValidationError("ZIP-файл пустой");
  if (input.byteLength > MAX_PROJECT_ARCHIVE_BYTES) throw new ArchiveValidationError("ZIP-файл больше 120 МБ");

  const seen = new Set<string>();
  let totalUncompressed = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(input, {
      filter: (file) => {
        const name = safePath(file.name);
        if (seen.has(name)) throw new ArchiveValidationError("В ZIP есть повторяющиеся пути файлов");
        if (seen.size >= MAX_ARCHIVE_FILES) throw new ArchiveValidationError("В ZIP слишком много файлов");
        if (file.originalSize > MAX_SINGLE_FILE_BYTES) throw new ArchiveValidationError(`Файл больше 100 МБ: ${name}`);
        totalUncompressed += file.originalSize;
        if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) throw new ArchiveValidationError("Распакованный архив больше 200 МБ");
        seen.add(name);
        return true;
      },
    });
  } catch (error) {
    if (error instanceof ArchiveValidationError) throw error;
    throw new ArchiveValidationError("Не удалось прочитать ZIP-архив");
  }

  const names = Object.keys(files);
  const checksumPaths = names.filter((name) => name === "CHECKSUMS.txt" || name.endsWith("/CHECKSUMS.txt"));
  if (checksumPaths.length !== 1) throw new ArchiveValidationError("В архиве должен быть ровно один CHECKSUMS.txt в корне данных");
  const checksumPath = checksumPaths[0]!;
  const root = checksumPath.slice(0, -"CHECKSUMS.txt".length);
  const worksPath = `${root}works.json`;
  requiredFile(files, worksPath);

  const checksumRows = new Map<string, string>();
  for (const line of strFromU8(requiredFile(files, checksumPath)).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = /^([0-9a-fA-F]{64}) ([ *])(.+)$/.exec(line);
    if (!match) throw new ArchiveValidationError("CHECKSUMS.txt имеет неподдерживаемый формат строки");
    const relative = safePath(match[3]!);
    if (relative === "CHECKSUMS.txt" || checksumRows.has(relative)) {
      throw new ArchiveValidationError("CHECKSUMS.txt содержит повторный или служебный путь");
    }
    checksumRows.set(relative, match[1]!.toLowerCase());
  }
  if (checksumRows.size === 0) throw new ArchiveValidationError("CHECKSUMS.txt пустой");

  for (const [relative, expected] of checksumRows) {
    const bytes = requiredFile(files, `${root}${relative}`);
    if (await sha256Hex(bytes) !== expected) throw new ArchiveValidationError(`Контрольная сумма не совпала: ${relative}`);
  }
  for (const name of names) {
    if (name === checksumPath) continue;
    if (!name.startsWith(root)) throw new ArchiveValidationError(`Файл находится вне корня данных: ${name}`);
    const relative = name.slice(root.length);
    if (!checksumRows.has(relative)) throw new ArchiveValidationError(`Файл не перечислен в CHECKSUMS.txt: ${relative}`);
  }

  const parsedWorks = worksSchema.safeParse(parseJson(requiredFile(files, worksPath), "works.json"));
  if (!parsedWorks.success) throw new ArchiveValidationError(`works.json не соответствует формату: ${zodMessage(parsedWorks.error)}`);
  const works = parsedWorks.data;
  const workIds = new Set<string>();
  const slugs = new Set<string>();
  const mediaIds = new Set<string>();
  const warnings: string[] = [];

  for (const work of works) {
    if (workIds.has(work.id) || slugs.has(work.slug)) throw new ArchiveValidationError(`Дублируется объект: ${work.slug}`);
    workIds.add(work.id);
    slugs.add(work.slug);
    const mediaFiles = new Set<string>();
    const imageOrders = new Set<number>();
    for (const image of work.images) {
      if (image.project_id !== work.id || mediaIds.has(image.id)) throw new ArchiveValidationError(`Некорректная привязка фото в объекте ${work.slug}`);
      if (imageOrders.has(image.sort_order)) throw new ArchiveValidationError(`Повторяется порядок фото в объекте ${work.slug}`);
      imageOrders.add(image.sort_order);
      mediaIds.add(image.id);
      const relative = safePath(image.file);
      if (!relative.startsWith(`works/${work.id}/`)) throw new ArchiveValidationError(`Фото находится вне папки объекта ${work.slug}`);
      if (mediaFiles.has(relative)) throw new ArchiveValidationError(`Файл использован повторно: ${relative}`);
      mediaFiles.add(relative);
      const bytes = requiredFile(files, `${root}${relative}`);
      if (bytes.byteLength === 0 || bytes.byteLength > 25 * 1024 * 1024) throw new ArchiveValidationError(`Недопустимый размер фото: ${relative}`);
      if (!imageMime(bytes)) throw new ArchiveValidationError(`Фото не является JPEG, PNG или WebP: ${relative}`);
      safePath(image.source_storage_path);
    }
    if (work.cover_image && !work.images.some((image) => image.file === work.cover_image)) {
      throw new ArchiveValidationError(`Обложка не найдена среди фото объекта ${work.slug}`);
    }
    const videoOrders = new Set<number>();
    for (const video of work.videos) {
      if (video.project_id !== work.id || mediaIds.has(video.id)) throw new ArchiveValidationError(`Некорректная привязка видео в объекте ${work.slug}`);
      if (videoOrders.has(video.sort_order)) throw new ArchiveValidationError(`Повторяется порядок видео в объекте ${work.slug}`);
      videoOrders.add(video.sort_order);
      mediaIds.add(video.id);
      const relative = safePath(video.file);
      if (!relative.startsWith(`works/${work.id}/`) || mediaFiles.has(relative)) throw new ArchiveValidationError(`Видео находится вне папки объекта ${work.slug}`);
      mediaFiles.add(relative);
      const bytes = requiredFile(files, `${root}${relative}`);
      if (bytes.byteLength !== video.size_bytes) throw new ArchiveValidationError(`Размер видео не совпадает с works.json: ${relative}`);
      if (!checkVideoSignature(bytes, video.mime_type)) throw new ArchiveValidationError(`Содержимое не соответствует типу видео: ${relative}`);
      safePath(video.source_storage_path);
      if (video.poster_file) {
        const posterRelative = safePath(video.poster_file);
        if (!posterRelative.startsWith(`works/${work.id}/`) || mediaFiles.has(posterRelative)) throw new ArchiveValidationError(`Обложка видео находится вне папки объекта ${work.slug}`);
        mediaFiles.add(posterRelative);
        if (imageMime(requiredFile(files, `${root}${posterRelative}`)) !== "image/jpeg") throw new ArchiveValidationError(`Обложка видео должна быть JPEG: ${posterRelative}`);
        safePath(video.source_poster_storage_path);
      }
    }
  }

  return {
    root,
    sha256: await sha256Hex(input),
    checksumsVerified: checksumRows.size,
    works,
    files,
    warnings,
  };
}
