import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { callTelegram, getTelegramConfig, isOwnBotToken } from "@/lib/telegram.server";

const relaySchema = z.object({
  chat_id: z.union([z.string().min(1).max(64), z.number()]),
  text: z.string().min(1).max(4096),
  parse_mode: z.literal("HTML").optional(),
  disable_web_page_preview: z.boolean().optional(),
});

/**
 * Ретранслятор уведомлений для сервера, которому недоступен Telegram.
 * Принимает только sendMessage и только от того, кто предъявил токен этого же бота;
 * сам токен в адресе и журналах не появляется. Дальше обращается к Telegram напрямую.
 */
export const Route = createFileRoute("/api/public/telegram-relay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { token } = getTelegramConfig();
        const presented = (request.headers.get("authorization") ?? "")
          .replace(/^Bearer\s+/i, "")
          .trim();
        if (!token || !(await isOwnBotToken(presented, token))) {
          return Response.json({ ok: false, description: "relay_unauthorized" }, { status: 401 });
        }
        const parsed = relaySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return Response.json({ ok: false, description: "relay_bad_request" }, { status: 400 });
        }
        const call = await callTelegram("sendMessage", parsed.data, token, { allowRelay: false });
        console.log(
          "TELEGRAM_RELAY",
          JSON.stringify({ ok: call.ok, status: call.status, attempts: call.attempts }),
        );
        const messageId = (call.result as { message_id?: number } | null)?.message_id ?? null;
        return Response.json(
          {
            ok: call.ok,
            error_code: call.errorCode,
            description: call.description,
            result: call.ok ? { message_id: messageId } : null,
          },
          { status: call.status ?? 502 },
        );
      },
    },
  },
});
