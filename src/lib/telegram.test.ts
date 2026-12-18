import { test } from "node:test";
import assert from "node:assert/strict";
import { callTelegram, getTelegramConfig, networkErrorCode, sendTelegramMessage } from "./telegram.server";

const TOKEN = "123456:TEST-TOKEN";
const env = { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: "42" };
const relayEnv = { ...env, TELEGRAM_RELAY_URL: "https://relay.example/api" };
const okBody = JSON.stringify({ ok: true, result: { message_id: 7 } });
const netError = (code: string) => Object.assign(new TypeError("fetch failed"), { cause: { code } });

type FetchCall = { url: string; headers: Record<string, string> };
function fakeFetch(handler: (url: string) => Response) {
  const calls: FetchCall[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    return handler(url);
  }) as typeof fetch;
  return { impl, calls };
}

async function quiet<T>(run: () => Promise<T>): Promise<{ value: T; logged: string }> {
  const original = { error: console.error, log: console.log };
  const lines: unknown[] = [];
  console.error = (...args: unknown[]) => void lines.push(args);
  console.log = (...args: unknown[]) => void lines.push(args);
  try {
    return { value: await run(), logged: JSON.stringify(lines) };
  } finally {
    console.error = original.error;
    console.log = original.log;
  }
}

test("reads trimmed credentials and ignores a non-https relay", () => {
  assert.deepEqual(
    getTelegramConfig({
      TELEGRAM_BOT_TOKEN: ` "${TOKEN}" `,
      TELEGRAM_CHAT_ID: " 42\n",
      TELEGRAM_RELAY_URL: "http://x",
    }),
    { token: TOKEN, chatId: "42" },
  );
});

test("sends once when the first transport answers", async () => {
  let httpsCalls = 0;
  const { impl, calls } = fakeFetch(() => new Response(okBody));
  const { value } = await quiet(() =>
    sendTelegramMessage("<b>x</b>", "t", {
      env,
      fetchImpl: impl,
      httpsRequest: async () => {
        httpsCalls += 1;
        return { kind: "response", status: 200, body: okBody };
      },
    }),
  );
  assert.deepEqual(value, { sent: true });
  assert.equal(httpsCalls, 1);
  assert.equal(calls.length, 0);
});

test("falls back to the next transport only when nothing was sent", async () => {
  const { impl } = fakeFetch(() => new Response(okBody));
  const call = await callTelegram("sendMessage", { chat_id: "42", text: "x" }, TOKEN, {
    env,
    fetchImpl: impl,
    httpsRequest: async () => ({ kind: "not_sent", code: "ETIMEDOUT" }),
  });
  assert.equal(call.ok, true);
  assert.deepEqual(
    call.attempts.map((a) => [a.transport, a.outcome]),
    [
      ["https_ipv4", "not_sent"],
      ["fetch", "response"],
    ],
  );
});

test("never retries after an ambiguous failure, so no duplicate is possible", async () => {
  const { impl, calls } = fakeFetch(() => new Response(okBody));
  const { value } = await quiet(() =>
    sendTelegramMessage("x", "t", {
      env: relayEnv,
      fetchImpl: impl,
      httpsRequest: async () => ({ kind: "ambiguous", code: "ECONNRESET" }),
    }),
  );
  assert.deepEqual(value, { sent: false, reason: "request_failed", detail: "unconfirmed:ECONNRESET" });
  assert.equal(calls.length, 0);
});

test("uses the relay with the token in a header, never in the URL", async () => {
  const { impl, calls } = fakeFetch((url) => {
    if (url.includes("api.telegram.org")) throw netError("ENETUNREACH");
    return new Response(okBody);
  });
  const { value } = await quiet(() =>
    sendTelegramMessage("x", "t", { env: relayEnv, fetchImpl: impl, httpsRequest: null }),
  );
  assert.deepEqual(value, { sent: true });
  assert.equal(calls[1]?.url, "https://relay.example/api");
  assert.equal(calls[1]?.headers["authorization"], `Bearer ${TOKEN}`);
});

test("reports an unreachable Telegram without throwing or logging the token", async () => {
  const { impl } = fakeFetch(() => {
    throw netError("ENOTFOUND");
  });
  const { value, logged } = await quiet(() =>
    sendTelegramMessage("x", "t", { env, fetchImpl: impl, httpsRequest: null }),
  );
  assert.deepEqual(value, { sent: false, reason: "request_failed", detail: "unreachable:ENOTFOUND" });
  assert.equal(logged.includes(TOKEN), false);
});

test("reports a Telegram API error with its status", async () => {
  const body = JSON.stringify({ ok: false, error_code: 403, description: "Forbidden: bot was blocked by the user" });
  const { value } = await quiet(() =>
    sendTelegramMessage("x", "t", {
      env,
      httpsRequest: async () => ({ kind: "response", status: 403, body }),
    }),
  );
  assert.deepEqual(value, {
    sent: false,
    reason: "api_error",
    detail: "403:Forbidden: bot was blocked by the user",
  });
});

test("returns missing_env without any network call", async () => {
  const { impl, calls } = fakeFetch(() => new Response(okBody));
  const { value } = await quiet(() =>
    sendTelegramMessage("x", "t", { env: {}, fetchImpl: impl, httpsRequest: null }),
  );
  assert.deepEqual(value, { sent: false, reason: "missing_env" });
  assert.equal(calls.length, 0);
});

test("extracts codes from nested and aggregate errors", () => {
  assert.equal(networkErrorCode(netError("ECONNREFUSED")), "ECONNREFUSED");
  assert.equal(
    networkErrorCode({ cause: { errors: [{ code: "ENETUNREACH" }, { code: "ETIMEDOUT" }] } }),
    "ETIMEDOUT",
  );
  assert.equal(networkErrorCode(Object.assign(new Error("x"), { name: "TimeoutError" })), "TIMEOUT");
});
