/**
 * Server-only helper: sends a Telegram notification about a new request.
 * Never throws and never blocks saving: without a token / chat id, or when
 * Telegram is unreachable, it only reports the reason.
 */
import {
  escapeTelegramHtml,
  getTelegramConfig,
  sendTelegramMessage,
  type TelegramNotifyResult,
} from "./telegram.server";

export { getTelegramConfig };
export type { TelegramNotifyResult };

export async function notifyTelegram(submission: {
  name: string;
  phone: string;
  comment: string;
}): Promise<TelegramNotifyResult> {
  const lines = [
    "🔔 <b>Новая заявка с сайта S&amp;M electric</b>",
    "",
    `👤 <b>Имя:</b> ${escapeTelegramHtml(submission.name)}`,
    `📞 <b>Телефон:</b> ${escapeTelegramHtml(submission.phone)}`,
  ];
  if (submission.comment.trim()) {
    lines.push(`💬 <b>Комментарий:</b> ${escapeTelegramHtml(submission.comment)}`);
  }
  return sendTelegramMessage(lines.join("\n").slice(0, 4000), "submission");
}
