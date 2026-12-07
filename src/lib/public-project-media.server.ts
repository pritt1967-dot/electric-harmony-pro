import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const LEGACY_REVIEW_PROJECT_ID = "6415eed6-2be1-4060-8611-f2541e8e9026";
const LEGACY_REVIEW_PHOTO_PATH = `${LEGACY_REVIEW_PROJECT_ID}/ev7-review-profi.jpg`;

export interface PublicProjectMediaQueries {
  hasPublishedImage(path: string): Promise<boolean>;
  hasPublishedPoster(path: string): Promise<boolean>;
  hasPublishedReview(path: string): Promise<boolean>;
  hasPublishedLegacyReview(path: string): Promise<boolean>;
  hasPublishedVideo(path: string): Promise<boolean>;
}

/**
 * Server-side publication checks for media from private Storage buckets.
 * Every query fails closed: an error or an empty result denies access.
 */
export function createPublicProjectMediaQueries(
  supabase: SupabaseClient<Database>,
): PublicProjectMediaQueries {
  return {
    async hasPublishedImage(path) {
      const { data, error } = await supabase
        .from("project_images")
        .select("id, projects!inner(is_published)")
        .eq("storage_path", path)
        .eq("projects.is_published", true)
        .limit(1);
      return !error && Boolean(data?.length);
    },
    async hasPublishedPoster(path) {
      const { data, error } = await supabase
        .from("project_videos")
        .select("id, projects!inner(is_published)")
        .eq("poster_path", path)
        .eq("projects.is_published", true)
        .limit(1);
      if (!error) return Boolean(data?.length);
      // Older schemas have no poster_path column; their poster_url names the same file.
      const legacy = await supabase
        .from("project_videos")
        .select("id, projects!inner(is_published)")
        .eq("poster_url", `/api/public/photo/${path}`)
        .eq("projects.is_published", true)
        .limit(1);
      return !legacy.error && Boolean(legacy.data?.length);
    },
    async hasPublishedReview(path) {
      if (!path) return false;
      const { data, error } = await supabase
        .rpc("published_client_reviews")
        .eq("photo_path", path)
        .limit(1);
      return !error && Boolean(data?.length);
    },
    async hasPublishedLegacyReview(path) {
      if (path !== LEGACY_REVIEW_PHOTO_PATH) return false;
      const { data, error } = await supabase
        .from("projects")
        .select("id")
        .eq("id", LEGACY_REVIEW_PROJECT_ID)
        .eq("is_published", true)
        .limit(1);
      return !error && Boolean(data?.length);
    },
    async hasPublishedVideo(path) {
      const { data, error } = await supabase
        .from("project_videos")
        .select("id, projects!inner(is_published)")
        .eq("storage_path", path)
        .eq("projects.is_published", true)
        .limit(1);
      return !error && Boolean(data?.length);
    },
  };
}

export async function canServePublicProjectPhoto(
  queries: PublicProjectMediaQueries,
  path: string,
): Promise<boolean> {
  const allowed = await Promise.all([
    queries.hasPublishedImage(path),
    queries.hasPublishedPoster(path),
    queries.hasPublishedReview(path),
    queries.hasPublishedLegacyReview(path),
  ]);
  return allowed.some(Boolean);
}

export async function canServePublicProjectVideo(
  queries: PublicProjectMediaQueries,
  path: string,
): Promise<boolean> {
  return queries.hasPublishedVideo(path);
}
