import { createFileRoute } from "@tanstack/react-router";

/**
 * Public read-only image proxy for the private "projects" storage bucket.
 * The server verifies publication before using its private Storage access.
 */
export const Route = createFileRoute("/api/public/photo/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const path = (params as { _splat?: string })._splat ?? "";
        if (!path || path.includes("..")) {
          return new Response("Not found", { status: 404 });
        }
        const { serveConfiguredPortfolioMedia } = await import('@/lib/portfolio-backend.server');
        const portfolioPhoto = await serveConfiguredPortfolioMedia('photo', path, request.url);
        if (portfolioPhoto) return portfolioPhoto;

        const [{ supabaseAdmin }, media] = await Promise.all([
          import("@/integrations/supabase/client.server"),
          import("@/lib/public-project-media.server"),
        ]);
        const queries = media.createPublicProjectMediaQueries(supabaseAdmin);
        if (!(await media.canServePublicProjectPhoto(queries, path))) {
          return new Response("Not found", { status: 404 });
        }
        const { data, error } = await supabaseAdmin.storage
          .from("projects")
          .download(path);

        if (error || !data) return new Response("Not found", { status: 404 });


        return new Response(await data.arrayBuffer(), {
          headers: {
            "Content-Type": data.type || "image/jpeg",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});
