import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { getPublicSupabaseConfig } from "@/lib/public-supabase-config";
import {
  imageMime,
  sha256Hex,
  type ArchiveImage,
  type ArchiveVideo,
  type ArchiveWork,
  type ParsedProjectArchive,
} from "@/lib/project-import-archive";
import type {
  ImportBackup,
  ImportEvent,
  ImportProjectPreview,
  ImportReport,
  ImportValidation,
} from "@/lib/project-import-shared";

type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
type ImageRow = Database["public"]["Tables"]["project_images"]["Row"];
type VideoRow = Database["public"]["Tables"]["project_videos"]["Row"];
type ProjectInsert = Database["public"]["Tables"]["projects"]["Insert"];
type ImageInsert = Database["public"]["Tables"]["project_images"]["Insert"];
type VideoInsert = Database["public"]["Tables"]["project_videos"]["Insert"];

export const LEGACY_GROUNDING_SLUG = "modulnoe-zazemlenie-podgotovka-zaryadnoj-stancii";
export const ORIGINAL_GROUNDING_SLUG = "montazh-modulnogo-zazemleniya-podgotovka-zaryadnoj-stancii";

export function matchingSlugs(slug: string): string[] {
  if (slug === LEGACY_GROUNDING_SLUG) return [slug, ORIGINAL_GROUNDING_SLUG];
  if (slug === ORIGINAL_GROUNDING_SLUG) return [slug, LEGACY_GROUNDING_SLUG];
  return [slug];
}

export type PlannedImage = {
  source: ArchiveImage;
  row: ImageInsert;
  bucket: "projects";
  storagePath: string;
  bytes: Uint8Array;
  sha256: string;
  mime: string;
};

export type PlannedVideo = {
  source: ArchiveVideo;
  row: VideoInsert;
  bucket: "work-videos";
  storagePath: string;
  bytes: Uint8Array;
  sha256: string;
  poster?: {
    bucket: "projects";
    storagePath: string;
    bytes: Uint8Array;
    sha256: string;
  };
};

export type PlannedProject = {
  source: ArchiveWork;
  targetId: string;
  action: "create" | "update";
  row: ProjectInsert;
  images: PlannedImage[];
  videos: PlannedVideo[];
};

export type PreparedProjectImport = {
  validation: ImportValidation;
  projects: PlannedProject[];
};

export type CurrentProjectData = {
  projects: ProjectRow[];
  images: ImageRow[];
  videos: VideoRow[];
};

function requiredArchiveFile(archive: ParsedProjectArchive, relative: string): Uint8Array {
  const bytes = archive.files[`${archive.root}${relative}`];
  if (!bytes) throw new Error(`В архиве отсутствует файл: ${relative}`);
  return bytes;
}

function targetStoragePath(sourcePath: string, sourceProjectId: string, targetProjectId: string): string {
  const prefix = `${sourceProjectId}/`;
  if (!sourcePath.startsWith(prefix) || sourcePath.length <= prefix.length) {
    throw new Error("Исходный путь медиа не принадлежит объекту");
  }
  return `${targetProjectId}/${sourcePath.slice(prefix.length)}`;
}

function cleanError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "Неизвестная ошибка";
  return message.replace(/Bearer\s+\S+|sb_(?:secret|publishable)_[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[скрыто]").slice(0, 1_000);
}

/** Pure matching/planning: no database or Storage writes are possible here. */
export async function buildImportPlan(
  archive: ParsedProjectArchive,
  current: CurrentProjectData,
  now = new Date().toISOString(),
): Promise<PreparedProjectImport> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const previews: ImportProjectPreview[] = [];
  const projects: PlannedProject[] = [];
  const claimedTargets = new Map<string, string>();

  for (const work of archive.works) {
    try {
      const slugs = matchingSlugs(work.slug);
      const byId = current.projects.find((row) => row.id === work.id);
      const bySlug = current.projects.find((row) => row.slug !== null && slugs.includes(row.slug));
      if (byId && bySlug && byId.id !== bySlug.id) throw new Error("ID и slug указывают на разные существующие объекты");
      if (byId && !slugs.includes(byId.slug ?? "")) throw new Error("ID объекта уже занят записью с другим slug");
      const existing = bySlug ?? byId;
      const targetId = existing?.id ?? work.id;
      const claimed = claimedTargets.get(targetId);
      if (claimed && claimed !== work.slug) throw new Error("Несколько объектов архива сопоставлены одной существующей записи");
      claimedTargets.set(targetId, work.slug);
      const matchedBy: ImportProjectPreview["matched_by"] = !existing ? "new" : existing.slug === work.slug ? "slug" : "slug-alias";
      previews.push({
        source_id: work.id,
        source_slug: work.slug,
        target_id: targetId,
        title: work.title,
        action: existing ? "update" : "create",
        matched_by: matchedBy,
        images: work.images.length,
        videos: work.videos.length,
      });

      const images: PlannedImage[] = [];
      for (const source of work.images) {
        const previous = current.images.find((row) => row.id === source.id);
        if (previous && previous.project_id !== targetId) throw new Error(`Фото ${source.id} уже привязано к другому объекту`);
        const storagePath = previous?.storage_path || targetStoragePath(source.source_storage_path, work.id, targetId);
        const pathOwner = current.images.find((row) => row.storage_path === storagePath && row.id !== source.id);
        const posterOwner = current.videos.find((row) => row.poster_path === storagePath);
        if (pathOwner || posterOwner) throw new Error(`Путь фото уже занят другой записью: ${storagePath}`);
        const bytes = requiredArchiveFile(archive, source.file);
        const mime = imageMime(bytes);
        if (!mime) throw new Error(`Неизвестный формат фото: ${source.file}`);
        images.push({
          source,
          row: {
            id: source.id,
            project_id: targetId,
            image_url: previous?.image_url || `/api/public/photo/${storagePath}`,
            storage_path: storagePath,
            caption: source.caption,
            alt: source.alt,
            sort_order: source.sort_order,
            created_at: source.created_at,
          },
          bucket: "projects",
          storagePath,
          bytes,
          sha256: await sha256Hex(bytes),
          mime,
        });
      }

      const videos: PlannedVideo[] = [];
      for (const source of work.videos) {
        const previous = current.videos.find((row) => row.id === source.id);
        if (previous && previous.project_id !== targetId) throw new Error(`Видео ${source.id} уже привязано к другому объекту`);
        const storagePath = previous?.storage_path || targetStoragePath(source.source_storage_path, work.id, targetId);
        const pathOwner = current.videos.find((row) => row.storage_path === storagePath && row.id !== source.id);
        if (pathOwner) throw new Error(`Путь видео уже занят другой записью: ${storagePath}`);
        const bytes = requiredArchiveFile(archive, source.file);
        let poster: PlannedVideo["poster"];
        if (source.poster_file) {
          const posterPath = previous?.poster_path || targetStoragePath(source.source_poster_storage_path, work.id, targetId);
          const imagePosterOwner = current.images.find((row) => row.storage_path === posterPath);
          const videoPosterOwner = current.videos.find((row) => row.poster_path === posterPath && row.id !== source.id);
          if (imagePosterOwner || videoPosterOwner) throw new Error(`Путь обложки видео уже занят: ${posterPath}`);
          const posterBytes = requiredArchiveFile(archive, source.poster_file);
          poster = { bucket: "projects", storagePath: posterPath, bytes: posterBytes, sha256: await sha256Hex(posterBytes) };
        }
        videos.push({
          source,
          row: {
            id: source.id,
            project_id: targetId,
            storage_path: storagePath,
            file_name: source.file_name,
            mime_type: source.mime_type,
            size_bytes: source.size_bytes,
            poster_path: poster?.storagePath ?? previous?.poster_path ?? "",
            poster_url: previous?.poster_url || (poster ? `/api/public/photo/${poster.storagePath}` : ""),
            caption: source.caption,
            sort_order: source.sort_order,
            created_at: source.created_at,
          },
          bucket: "work-videos",
          storagePath,
          bytes,
          sha256: await sha256Hex(bytes),
          ...(poster ? { poster } : {}),
        });
      }

      const cover = images.find((image) => image.source.file === work.cover_image)?.row.image_url ?? "";
      const row: ProjectInsert = {
        id: targetId,
        title: work.title,
        description: work.description,
        location: work.location,
        work_date: work.work_date,
        cover_image: cover,
        sort_order: work.sort_order,
        is_published: work.is_published,
        created_at: work.created_at,
        updated_at: work.updated_at,
        slug: work.slug,
        city: work.city,
        category: work.category,
        task: work.task,
        works_done: work.works_done,
        equipment: work.equipment,
        result_text: work.result_text,
        cost_text: work.cost_text,
        service_slug: work.service_slug,
        seo_title: work.seo_title,
        seo_description: work.seo_description,
        customer_name: work.customer_name,
        lights_text: work.lights_text,
        warranty_text: work.warranty_text,
        notes_text: work.notes_text,
      };
      projects.push({ source: work, targetId, action: existing ? "update" : "create", row, images, videos });

      const retainedImages = current.images.filter((row) => row.project_id === targetId && !work.images.some((image) => image.id === row.id)).length;
      const retainedVideos = current.videos.filter((row) => row.project_id === targetId && !work.videos.some((video) => video.id === row.id)).length;
      if (retainedImages || retainedVideos) warnings.push(`${work.slug}: ${retainedImages} дополнительных фото и ${retainedVideos} видео сохранены без удаления`);
    } catch (error) {
      errors.push(`${work.slug}: ${cleanError(error)}`);
    }
  }

  const targetIds = new Set(previews.map((project) => project.target_id));
  const imageIds = new Set(archive.works.flatMap((work) => work.images.map((image) => image.id)));
  const videoIds = new Set(archive.works.flatMap((work) => work.videos.map((video) => video.id)));
  const backup: ImportBackup = {
    format: "sm-electric-project-backup",
    version: 1,
    created_at: now,
    archive_sha256: archive.sha256,
    projects: current.projects.filter((row) => targetIds.has(row.id) || workIdsHas(archive, row.id)),
    project_images: current.images.filter((row) => targetIds.has(row.project_id) || imageIds.has(row.id)),
    project_videos: current.videos.filter((row) => targetIds.has(row.project_id) || videoIds.has(row.id)),
  };

  return {
    validation: {
      archive_sha256: archive.sha256,
      archive_root: archive.root.replace(/\/$/, "") || "корень ZIP",
      checksums_verified: archive.checksumsVerified,
      counts: {
        projects: archive.works.length,
        images: archive.works.reduce((sum, work) => sum + work.images.length, 0),
        videos: archive.works.reduce((sum, work) => sum + work.videos.length, 0),
      },
      projects: previews,
      errors,
      warnings: [...archive.warnings, ...warnings],
      backup,
    },
    projects,
  };
}

function workIdsHas(archive: ParsedProjectArchive, id: string): boolean {
  return archive.works.some((work) => work.id === id);
}

export async function prepareProjectImport(
  supabase: SupabaseClient<Database>,
  archive: ParsedProjectArchive,
): Promise<PreparedProjectImport> {
  const [projects, images, videos] = await Promise.all([
    supabase.from("projects").select("*").order("sort_order", { ascending: true }).limit(1_000),
    supabase.from("project_images").select("*").order("sort_order", { ascending: true }).limit(5_000),
    supabase.from("project_videos").select("*").order("sort_order", { ascending: true }).limit(1_000),
  ]);
  for (const [label, result] of [["объектов", projects], ["фотографий", images], ["видео", videos]] as const) {
    if (result.error) throw new Error(`Не удалось прочитать текущие записи ${label}: ${cleanError(result.error)}`);
  }
  return buildImportPlan(archive, {
    projects: projects.data ?? [],
    images: images.data ?? [],
    videos: videos.data ?? [],
  });
}

export interface ImportStore {
  download(bucket: "projects" | "work-videos", path: string): Promise<Uint8Array | null>;
  upload(bucket: "projects" | "work-videos", path: string, bytes: Uint8Array, mime: string): Promise<void>;
  upsertProject(row: ProjectInsert): Promise<void>;
  upsertImage(row: ImageInsert): Promise<void>;
  upsertVideo(row: VideoInsert): Promise<void>;
}

function storageStatus(error: unknown): string {
  return String((error as { statusCode?: string | number } | null)?.statusCode ?? "");
}

export function createSupabaseImportStore(supabase: SupabaseClient<Database>): ImportStore {
  return {
    async download(bucket, path) {
      const info = await supabase.storage.from(bucket).info(path);
      if (info.error) {
        if (storageStatus(info.error) === "400" || storageStatus(info.error) === "404") return null;
        throw info.error;
      }
      if (!info.data) return null;
      const result = await supabase.storage.from(bucket).download(path);
      if (result.error) throw result.error;
      return new Uint8Array(await result.data.arrayBuffer());
    },
    async upload(bucket, path, bytes, mime) {
      const result = await supabase.storage.from(bucket).upload(path, bytes, { contentType: mime, upsert: false });
      if (result.error) throw result.error;
    },
    async upsertProject(row) {
      const result = await supabase.from("projects").upsert(row, { onConflict: "id" }).select("id").single();
      if (result.error || !result.data) throw result.error ?? new Error("Запись объекта не подтверждена");
    },
    async upsertImage(row) {
      const result = await supabase.from("project_images").upsert(row, { onConflict: "id" }).select("id").single();
      if (result.error || !result.data) throw result.error ?? new Error("Запись фотографии не подтверждена");
    },
    async upsertVideo(row) {
      const result = await supabase.from("project_videos").upsert(row, { onConflict: "id" }).select("id").single();
      if (result.error || !result.data) throw result.error ?? new Error("Запись видео не подтверждена");
    },
  };
}

export async function executeProjectImport(
  store: ImportStore,
  prepared: PreparedProjectImport,
  emit: (event: ImportEvent) => void,
): Promise<ImportReport> {
  if (prepared.validation.errors.length) throw new Error("Импорт запрещён: сначала исправьте ошибки проверки архива");
  const report: ImportReport = {
    archive_sha256: prepared.validation.archive_sha256,
    started_at: new Date().toISOString(),
    finished_at: "",
    projects_created: 0,
    projects_updated: 0,
    projects_failed: 0,
    images_written: 0,
    videos_written: 0,
    files_uploaded: 0,
    files_reused: 0,
    errors: [],
  };
  const total = prepared.projects.length;
  emit({ type: "start", total_steps: total, total_projects: total });
  // A fresh backup is materialized before the first write; the same affected rows
  // were offered for download after the read-only preview.
  emit({ type: "backup", backup: prepared.validation.backup });

  const ensureFile = async (bucket: "projects" | "work-videos", path: string, bytes: Uint8Array, sha256: string, mime: string) => {
    const existing = await store.download(bucket, path);
    if (existing) {
      if (await sha256Hex(existing) !== sha256) throw new Error(`Существующий файл отличается от архива и не был перезаписан: ${path}`);
      report.files_reused += 1;
      return;
    }
    await store.upload(bucket, path, bytes, mime);
    report.files_uploaded += 1;
    const verified = await store.download(bucket, path);
    if (!verified || await sha256Hex(verified) !== sha256) throw new Error(`Загрузка файла не подтверждена чтением: ${path}`);
  };

  for (const [index, project] of prepared.projects.entries()) {
    const label = project.source.slug;
    emit({ type: "progress", completed: index, total, message: `${label}: проверка и загрузка медиа` });
    try {
      // Every byte is uploaded and read back before any row of this object changes.
      for (const image of project.images) await ensureFile(image.bucket, image.storagePath, image.bytes, image.sha256, image.mime);
      for (const video of project.videos) {
        await ensureFile(video.bucket, video.storagePath, video.bytes, video.sha256, video.source.mime_type);
        if (video.poster) await ensureFile(video.poster.bucket, video.poster.storagePath, video.poster.bytes, video.poster.sha256, "image/jpeg");
      }
      await store.upsertProject(project.row);
      for (const image of project.images) {
        await store.upsertImage(image.row);
        report.images_written += 1;
      }
      for (const video of project.videos) {
        await store.upsertVideo(video.row);
        report.videos_written += 1;
      }
      if (project.action === "create") report.projects_created += 1;
      else report.projects_updated += 1;
      emit({ type: "progress", completed: index + 1, total, message: `${label}: готово` });
    } catch (error) {
      const message = `${label}: ${cleanError(error)}`;
      report.projects_failed += 1;
      report.errors.push(message);
      emit({ type: "progress", completed: index + 1, total, message: `${label}: ошибка — ${cleanError(error)}` });
    }
  }
  report.finished_at = new Date().toISOString();
  emit({ type: "complete", report });
  return report;
}

export function assertProjectImportAdminRole(isAdmin: boolean): void {
  if (!isAdmin) throw new Error("FORBIDDEN");
}

export async function authenticateProjectImportAdmin(request: Request): Promise<SupabaseClient<Database>> {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) throw new Error("UNAUTHORIZED");
  const token = authorization.slice(7).trim();
  if (!token || token.split(".").length !== 3) throw new Error("UNAUTHORIZED");
  const { url, key } = getPublicSupabaseConfig();
  const supabase = createClient<Database>(url, key, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const claims = await supabase.auth.getClaims(token);
  if (claims.error || !claims.data?.claims.sub) throw new Error("UNAUTHORIZED");
  const role = await supabase.rpc("has_role", { _user_id: claims.data.claims.sub, _role: "admin" });
  if (role.error) throw new Error("Не удалось проверить роль администратора");
  assertProjectImportAdminRole(Boolean(role.data));
  return supabase;
}
