import { createFileRoute } from "@tanstack/react-router";

/**
 * Public read-only video link for the private "work-videos" bucket.
 * The server verifies publication before signing with private Storage access;
 * the browser streams with Range requests
 * directly from storage instead of buffering the whole file here.
 */
export const Route = createFileRoute("/api/public/video/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const path = (params as { _splat?: string })._splat ?? "";
        if (!path || path.includes("..") || !/\.(mp4|webm|mov)$/i.test(path)) {
          return new Response("Not found", { status: 404 });
        }
        const { serveConfiguredPortfolioMedia } = await import('@/lib/portfolio-backend.server');
        const portfolioVideo = await serveConfiguredPortfolioMedia('video', path, request.url);
        if (portfolioVideo) return portfolioVideo;
        const [{ supabaseAdmin }, media] = await Promise.all([
          import("@/integrations/supabase/client.server"),
          import("@/lib/public-project-media.server"),
        ]);
        const queries = media.createPublicProjectMediaQueries(supabaseAdmin);
        if (!(await media.canServePublicProjectVideo(queries, path))) {
          return new Response("Not found", { status: 404 });
        }
        const { data, error } = await supabaseAdmin.storage
          .from("work-videos")
          .createSignedUrl(path, 60 * 60 * 6);
        if (error || !data?.signedUrl) return new Response("Not found", { status: 404 });
        return new Response(null, {
          status: 302,
          headers: { Location: data.signedUrl, "Cache-Control": "private, max-age=3600" },
        });
      },
    },
  },
});
