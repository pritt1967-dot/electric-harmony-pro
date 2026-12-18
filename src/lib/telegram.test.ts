import { test } from "node:test";
import assert from "node:assert/strict";
import { callTelegram, getTelegramConfig, networkErrorCode, sendTelegramMessage } from "./telegram.server";

const TOKEN = "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi";
const RELAY = "https://nppincxonqwajdoxqbla.supabase.co/functions/v1/telegram-relay";
const env = { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: "42" };
const okBody = JSON.stringify({ ok: true, result: { message_id: 7 } });
const netError = (code: string) => Object.assign(new TypeError("fetch failed"), { cause: { code } });

function fakeFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  return { impl, calls };
}

async function quiet<T>(run: () => Promise<T>): Promise<{ value: T; logged: string }> {
  const original = { error: console.error, log: console.log };
  const lines: unknown[] = [];
  console.error = (...args: unknown[]) => void lines.push(args);
  console.log = (...args: unknown[]) => void lines.push(args);
  try { return { value: await run(), logged: JSON.stringify(lines) }; }
  finally { console.error = original.error; console.log = original.log; }
}

test("uses the first-party Supabase relay, not a configurable Lovable URL", () => {
  assert.deepEqual(getTelegramConfig({
    ...env,
    TELEGRAM_RELAY_URL: "https://some-lovable-project.lovable.app/api/public/telegram-relay",
  }), { token: TOKEN, chatId: "42", relayUrl: RELAY });
});

test("sends a Telegram method through the relay using a bearer header", async () => {
  const { impl, calls } = fakeFetch(() => new Response(okBody, { status: 200 }));
  const { value } = await quiet(() => sendTelegramMessage("<b>test</b>", "test", {
    env, fetchImpl: impl, httpsRequest: null,
  }));
  assert.deepEqual(value, { sent: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, RELAY);
  const headers = new Headers(calls[0]?.init?.headers);
  assert.equal(headers.get("authorization"), `Bearer ${TOKEN}`);
  assert.equal(calls[0]?.url.includes(TOKEN), false);
  const body = JSON.parse(String(calls[0]?.init?.body));
  assert.equal(body.method, "sendMessage");
  assert.equal(body.payload.chat_id, "42");
  assert.equal(body.payload.text, "<b>test</b>");
});

test("health methods also use relay so diagnostics reflect the production route", async () => {
  const { impl, calls } = fakeFetch((_url, init) => {
    const body = JSON.parse(String(init?.body));
    if (body.method === "getMe") return new Response(JSON.stringify({ ok: true, result: { id: 1, is_bot: true } }));
    return new Response(JSON.stringify({ ok: true, result: { id: 42, type: "private" } }));
  });
  const me = await callTelegram("getMe", {}, TOKEN, { env, fetchImpl: impl, httpsRequest: null });
  const chat = await callTelegram("getChat", { chat_id: "42" }, TOKEN, { env, fetchImpl: impl, httpsRequest: null });
  assert.equal(me.ok, true);
  assert.equal(chat.ok, true);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.url === RELAY));
});

test("does not retry after an ambiguous relay response", async () => {
  const { impl, calls } = fakeFetch(() => { throw netError("ECONNRESET"); });
  const { value } = await quiet(() => sendTelegramMessage("x", "test", {
    env, fetchImpl: impl,
    httpsRequest: async () => ({ kind: "response", status: 200, body: okBody }),
  }));
  assert.deepEqual(value, { sent: false, reason: "request_failed", detail: "unconfirmed:ECONNRESET" });
  assert.equal(calls.length, 1);
});

test("does not log the bot token when relay is unreachable", async () => {
  const { impl } = fakeFetch(() => { throw netError("ENOTFOUND"); });
  const { value, logged } = await quiet(() => sendTelegramMessage("x", "test", {
    env, fetchImpl: impl, httpsRequest: null,
  }));
  assert.deepEqual(value, { sent: false, reason: "request_failed", detail: "unreachable:ENOTFOUND" });
  assert.equal(logged.includes(TOKEN), false);
});

test("reports Telegram API errors without retrying and without losing the status", async () => {
  const body = JSON.stringify({ ok: false, error_code: 403, description: "Forbidden" });
  const { impl } = fakeFetch(() => new Response(body, { status: 403 }));
  const { value } = await quiet(() => sendTelegramMessage("x", "test", {
    env, fetchImpl: impl, httpsRequest: null,
  }));
  assert.deepEqual(value, { sent: false, reason: "api_error", detail: "403:Forbidden" });
});

test("returns missing_env without any network call", async () => {
  const { impl, calls } = fakeFetch(() => new Response(okBody));
  const { value } = await quiet(() => sendTelegramMessage("x", "test", {
    env: {}, fetchImpl: impl, httpsRequest: null,
  }));
  assert.deepEqual(value, { sent: false, reason: "missing_env" });
  assert.equal(calls.length, 0);
});

test("extracts codes from nested and aggregate errors", () => {
  assert.equal(networkErrorCode(netError("ECONNREFUSED")), "ECONNREFUSED");
  assert.equal(networkErrorCode({ cause: { errors: [{ code: "ENETUNREACH" }, { code: "ETIMEDOUT" }] } }), "ETIMEDOUT");
  assert.equal(networkErrorCode(Object.assign(new Error("x"), { name: "TimeoutError" })), "TIMEOUT");
});
