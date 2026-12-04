export type ImportBackup = {
  format: "sm-electric-project-backup";
  version: 1;
  created_at: string;
  archive_sha256: string;
  projects: unknown[];
  project_images: unknown[];
  project_videos: unknown[];
};

export type ImportProjectPreview = {
  source_id: string;
  source_slug: string;
  target_id: string;
  title: string;
  action: "create" | "update";
  matched_by: "slug" | "slug-alias" | "new";
  images: number;
  videos: number;
};

export type ImportValidation = {
  archive_sha256: string;
  archive_root: string;
  checksums_verified: number;
  counts: { projects: number; images: number; videos: number };
  projects: ImportProjectPreview[];
  errors: string[];
  warnings: string[];
  backup: ImportBackup;
};

export type ImportReport = {
  archive_sha256: string;
  started_at: string;
  finished_at: string;
  projects_created: number;
  projects_updated: number;
  projects_failed: number;
  images_written: number;
  videos_written: number;
  files_uploaded: number;
  files_reused: number;
  errors: string[];
};

export type ImportEvent =
  | { type: "start"; total_steps: number; total_projects: number }
  | { type: "backup"; backup: ImportBackup }
  | { type: "progress"; completed: number; total: number; message: string }
  | { type: "complete"; report: ImportReport };
