import { createFileRoute } from "@tanstack/react-router";
import {
  callTelegram,
  getTelegramConfig,
  isOwnBotToken,
  sendTelegramMessage,
} from "@/lib/telegram.server";

function bearer(request: Request): string {
  return (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
}

/**
 * Диагностика доставки заявок в Telegram.
 * GET возвращает ТОЛЬКО признаки наличия/валидности настроек и сетевой путь — без значений.
 * POST отправляет тестовое сообщение и требует токен бота в Authorization: Bearer.
 */
export const Route = createFileRoute("/api/public/telegram-health")({
  server: {
    handlers: {
      GET: async () => {
        const { token, chatId, relayUrl } = getTelegramConfig();
        const base = {
          hasToken: Boolean(token),
          hasChatId: Boolean(chatId),
          relayConfigured: Boolean(relayUrl),
        };
        if (!token || !chatId) {
          return Response.json({ ...base, botOk: false, reason: "missing_env" });
        }

        const me = await callTelegram("getMe", {}, token);
        const botId = (me.result as { id?: number } | null)?.id ?? null;

        // Проверяем, что chat_id указывает на реальный чат (а не на самого бота).
        const chat = me.ok ? await callTelegram("getChat", { chat_id: chatId }, token) : null;
        const chatInfo = (chat?.result as { id?: number; type?: string } | null) ?? null;
        let chatOk = chat?.ok === true;
        let chatError = chat ? chat.description : null;
        if (chatOk && botId !== null && chatInfo?.id === botId) {
          chatOk = false;
          chatError = "chat_id указывает на самого бота";
        }

        return Response.json({
          ...base,
          botOk: me.ok,
          status: me.status ?? 0,
          botError: me.ok ? null : me.description,
          chatOk,
          chatType: chatInfo?.type ?? null,
          chatError,
          attempts: me.attempts,
        });
      },
      // Проверка реальной доставки: отправляет тестовое сообщение в чат.
      POST: async ({ request }) => {
        const { token } = getTelegramConfig();
        if (!token) return Response.json({ sent: false, reason: "missing_env" });
        if (!(await isOwnBotToken(bearer(request), token))) {
          return Response.json({ sent: false, reason: "unauthorized" }, { status: 401 });
        }
        const result = await sendTelegramMessage(
          "✅ Тестовое сообщение: проверка доставки заявок с сайта.",
          "health_test",
        );
        return Response.json(result);
      },
    },
  },
});
