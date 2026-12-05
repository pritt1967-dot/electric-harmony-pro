import { createFileRoute } from "@tanstack/react-router";

const MAX_REQUEST_BYTES = 125 * 1024 * 1024;

function jsonError(error: unknown, fallback = "Не удалось обработать архив") {
  const message = error instanceof Error ? error.message : fallback;
  if (message === "UNAUTHORIZED") return Response.json({ error: "Требуется вход администратора" }, { status: 401 });
  if (message === "FORBIDDEN") return Response.json({ error: "Недостаточно прав для импорта объектов" }, { status: 403 });
  return Response.json({ error: message || fallback }, { status: 400 });
}

export const Route = createFileRoute("/api/admin/project-import")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const declaredBytes = Number(request.headers.get("content-length") ?? 0);
          if (declaredBytes > MAX_REQUEST_BYTES) return Response.json({ error: "ZIP-файл больше 120 МБ" }, { status: 413 });

          // Authenticate before consuming a potentially large request body.
          const server = await import("@/lib/project-import.server");
          const supabase = await server.authenticateProjectImportAdmin(request);
          const form = await request.formData();
          const action = form.get("action");
          const archiveFile = form.get("archive");
          if (action !== "preview" && action !== "import") return Response.json({ error: "Неизвестное действие" }, { status: 400 });
          if (!(archiveFile instanceof File)) return Response.json({ error: "Выберите ZIP-архив" }, { status: 400 });

          const { MAX_PROJECT_ARCHIVE_BYTES, parseProjectArchive } = await import("@/lib/project-import-archive");
          if (archiveFile.size === 0 || archiveFile.size > MAX_PROJECT_ARCHIVE_BYTES) {
            return Response.json({ error: "ZIP-файл пустой или больше 120 МБ" }, { status: 413 });
          }
          const archive = await parseProjectArchive(new Uint8Array(await archiveFile.arrayBuffer()));
          if (action === "import") {
            const expectedSha = String(form.get("expected_sha256") ?? "");
            if (!/^[0-9a-f]{64}$/.test(expectedSha) || expectedSha !== archive.sha256) {
              return Response.json({ error: "Файл изменился после проверки. Проверьте архив ещё раз." }, { status: 409 });
            }
            if (form.get("confirmation") !== "IMPORT" || form.get("backup_confirmed") !== "true") {
              return Response.json({ error: "Требуется резервная копия и явное подтверждение импорта" }, { status: 409 });
            }
          }

          const prepared = await server.prepareProjectImport(supabase, archive);
          if (action === "preview") {
            return Response.json(prepared.validation, { headers: { "cache-control": "no-store" } });
          }
          if (prepared.validation.errors.length) {
            return Response.json({ error: "Импорт не запущен: архив содержит ошибки", validation: prepared.validation }, { status: 409 });
          }

          const encoder = new TextEncoder();
          const stream = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                await server.executeProjectImport(server.createSupabaseImportStore(supabase), prepared, (event) => {
                  controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
                });
                controller.close();
              } catch (error) {
                controller.error(error);
              }
            },
          });
          return new Response(stream, {
            headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
          });
        } catch (error) {
          return jsonError(error);
        }
      },
    },
  },
});
