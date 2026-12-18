/**
 * Server-only Telegram transport shared by every notification on the site.
 *
 * Order of attempts (the next one runs only when the previous one provably
 * never reached Telegram, so a message is never delivered twice):
 *   1. the project's independent Supabase Edge relay;
 *   2. Node-only direct HTTPS over IPv4;
 *   3. the runtime's direct fetch.
 *
 * The bot token is never logged, returned or placed in a relay URL.
 */

const TELEGRAM_HOST = "api.telegram.org";
const DIRECT_TIMEOUT_MS = 7000;
const FETCH_TIMEOUT_MS = 12000;
const RELAY_TIMEOUT_MS = 10000;

export type TelegramTransport = "https_ipv4" | "fetch" | "relay";

export type TelegramAttempt = {
  transport: TelegramTransport;
  /** response: Telegram answered; not_sent: never connected; ambiguous: connected, outcome unknown. */
  outcome: "response" | "not_sent" | "ambiguous";
  status?: number;
  code?: string;
  ms: number;
};

export type TelegramCallResult = {
  ok: boolean;
  status: number | null;
  errorCode: number | null;
  description: string | null;
  result: unknown;
  attempts: TelegramAttempt[];
};

type RawOutcome =
  | { kind: "response"; status: number; body: string }
  | { kind: "not_sent"; code: string }
  | { kind: "ambiguous"; code: string };

export type TelegramDeps = {
  fetchImpl?: typeof fetch;
  /** Overrides the Node HTTPS transport; `null` disables it (tests, non-Node runtimes). */
  httpsRequest?: ((path: string, body: string) => Promise<RawOutcome>) | null;
  env?: Record<string, string | undefined>;
};

/** Reads the Telegram credentials from the server runtime (never exposed to the client). */
export function getTelegramConfig(env: Record<string, string | undefined> = process.env): {
  token?: string;
  chatId?: string;
  relayUrl?: string;
} {
  const pick = (...names: string[]) => {
    for (const name of names) {
      const value = env[name]?.trim().replace(/^["']|["']$/g, "");
      if (value) return value;
    }
    return undefined;
  };
  const token = pick("TELEGRAM_BOT_TOKEN", "TELEGRAM_TOKEN");
  const chatId = pick("TELEGRAM_CHAT_ID", "TELEGRAM_CHATID");
  // Fixed first-party relay in this project's Supabase instance. Ignore legacy
  // TELEGRAM_RELAY_URL values (which may point at Lovable) to keep production independent.
  const relayUrl = "https://nppincxonqwajdoxqbla.supabase.co/functions/v1/telegram-relay";
  return {
    ...(token ? { token } : {}),
    ...(chatId ? { chatId } : {}),
    ...(relayUrl && /^https:\/\//i.test(relayUrl) ? { relayUrl } : {}),
  };
}

/** Error codes raised before any byte of the request could reach Telegram. */
const NOT_SENT_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "EADDRNOTAVAIL",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "CERT_HAS_EXPIRED",
]);

/** Extracts a short network error code; never returns the message (it may embed a URL). */
export function networkErrorCode(error: unknown): string {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const item = current as { code?: unknown; name?: unknown; cause?: unknown; errors?: unknown };
    if (typeof item.code === "string" && item.code) return item.code;
    if (Array.isArray(item.errors) && item.errors.length > 0) {
      const nested = networkErrorCode(item.errors[item.errors.length - 1]);
      if (nested !== "UNKNOWN") return nested;
    }
    if (item.name === "TimeoutError" || item.name === "AbortError") return "TIMEOUT";
    current = item.cause;
  }
  return "UNKNOWN";
}

function isNodeRuntime(): boolean {
  const nav = (globalThis as { navigator?: { userAgent?: string } }).navigator;
  if (nav?.userAgent === "Cloudflare-Workers") return false;
  return typeof process !== "undefined" && process.release?.name === "node";
}

/** Direct HTTPS over IPv4 on a fresh socket, so we know whether TLS was ever established. */
async function nodeHttpsRequest(path: string, body: string): Promise<RawOutcome> {
  const https = await import("node:https");
  return new Promise<RawOutcome>((resolve) => {
    let connected = false;
    let settled = false;
    const finish = (outcome: RawOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };
    const req = https.request(
      {
        hostname: TELEGRAM_HOST,
        path,
        method: "POST",
        family: 4,
        agent: false,
        timeout: DIRECT_TIMEOUT_MS,
        headers: {
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () =>
          finish({
            kind: "response",
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
        res.on("error", (error) => finish({ kind: "ambiguous", code: networkErrorCode(error) }));
      },
    );
    req.on("socket", (socket) => {
      socket.once("secureConnect", () => {
        connected = true;
      });
    });
    req.on("timeout", () => {
      req.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }));
    });
    req.on("error", (error) => {
      const code = networkErrorCode(error);
      finish(connected ? { kind: "ambiguous", code } : { kind: "not_sent", code });
    });
    req.end(body);
  });
}

async function fetchRequest(
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: string,
  timeoutMs: number,
): Promise<RawOutcome> {
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "content-type": "application/json", ...headers },
      body,
    });
  } catch (error) {
    const code = networkErrorCode(error);
    return NOT_SENT_CODES.has(code) ? { kind: "not_sent", code } : { kind: "ambiguous", code };
  }
  try {
    return { kind: "response", status: res.status, body: await res.text() };
  } catch (error) {
    return { kind: "ambiguous", code: networkErrorCode(error) };
  }
}

function parseTelegramBody(body: string): {
  ok: boolean;
  errorCode: number | null;
  description: string | null;
  result: unknown;
} {
  try {
    const parsed = JSON.parse(body) as {
      ok?: unknown;
      error_code?: unknown;
      description?: unknown;
      result?: unknown;
    };
    return {
      ok: parsed.ok === true,
      errorCode: typeof parsed.error_code === "number" ? parsed.error_code : null,
      description: typeof parsed.description === "string" ? parsed.description.slice(0, 300) : null,
      result: parsed.result ?? null,
    };
  } catch {
    return { ok: false, errorCode: null, description: "invalid_json", result: null };
  }
}

/**
 * Calls one Telegram Bot API method through the independent relay first.
 * Direct Telegram transports are fallback-only when the relay request provably
 * never left the client; ambiguous outcomes are never retried.
 */
export async function callTelegram(
  method: "sendMessage" | "getMe" | "getChat",
  payload: Record<string, unknown>,
  token: string,
  deps: TelegramDeps & { allowRelay?: boolean } = {},
): Promise<TelegramCallResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const httpsImpl =
    deps.httpsRequest === undefined ? (isNodeRuntime() ? nodeHttpsRequest : null) : deps.httpsRequest;
  const { relayUrl } = getTelegramConfig(deps.env);
  const body = JSON.stringify(payload);
  const path = `/bot${token}/${method}`;
  const attempts: TelegramAttempt[] = [];

  const run = async (transport: TelegramTransport, call: () => Promise<RawOutcome>) => {
    const started = Date.now();
    let outcome: RawOutcome;
    try {
      outcome = await call();
    } catch (error) {
      // The transport itself could not start (e.g. module missing): nothing was sent.
      outcome = { kind: "not_sent", code: networkErrorCode(error) };
    }
    attempts.push({
      transport,
      outcome: outcome.kind,
      ms: Date.now() - started,
      ...(outcome.kind === "response" ? { status: outcome.status } : { code: outcome.code }),
    });
    return outcome;
  };

  const steps: Array<[TelegramTransport, () => Promise<RawOutcome>]> = [];
  // Prefer the independent Supabase relay: REG.RU's direct Telegram route is
  // known to terminate before TLS. The relay uses the caller's bot token only
  // in an Authorization header and never stores or logs it.
  if (relayUrl && deps.allowRelay !== false) {
    const relayBody = JSON.stringify({ method, payload });
    steps.push([
      "relay",
      () =>
        fetchRequest(
          fetchImpl,
          relayUrl,
          { authorization: `Bearer ${token}` },
          relayBody,
          RELAY_TIMEOUT_MS,
        ),
    ]);
  }
  if (httpsImpl) steps.push(["https_ipv4", () => httpsImpl(path, body)]);
  steps.push([
    "fetch",
    () => fetchRequest(fetchImpl, `https://${TELEGRAM_HOST}${path}`, {}, body, FETCH_TIMEOUT_MS),
  ]);

  let last: RawOutcome = { kind: "not_sent", code: "NO_TRANSPORT" };
  for (const [transport, call] of steps) {
    last = await run(transport, call);
    if (last.kind !== "not_sent") break;
  }

  if (last.kind !== "response") {
    return {
      ok: false,
      status: null,
      errorCode: null,
      description: last.kind === "ambiguous" ? `unconfirmed:${last.code}` : `unreachable:${last.code}`,
      result: null,
      attempts,
    };
  }
  const parsed = parseTelegramBody(last.body);
  return {
    ok: last.status >= 200 && last.status < 300 && parsed.ok,
    status: last.status,
    errorCode: parsed.errorCode,
    description: parsed.description,
    result: parsed.result,
    attempts,
  };
}

export type TelegramNotifyResult =
  | { sent: true }
  | { sent: false; reason: "missing_env" | "api_error" | "request_failed"; detail?: string };

/**
 * Sends one HTML message to the configured chat. Never throws: a Telegram
 * failure must not break the action that triggered the notification.
 */
export async function sendTelegramMessage(
  html: string,
  label: string,
  deps: TelegramDeps = {},
): Promise<TelegramNotifyResult> {
  const { token, chatId } = getTelegramConfig(deps.env);
  if (!token || !chatId) {
    console.error("TELEGRAM_ERROR", label, "missing_env", {
      hasToken: Boolean(token),
      hasChatId: Boolean(chatId),
    });
    return { sent: false, reason: "missing_env" };
  }

  try {
    let call = await callTelegram(
      "sendMessage",
      { chat_id: chatId, text: html, parse_mode: "HTML", disable_web_page_preview: true },
      token,
      deps,
    );
    // Telegram rejected the markup: nothing was delivered, so plain text is not a duplicate.
    if (!call.ok && call.status === 400 && /parse|entit/i.test(call.description ?? "")) {
      const plain = html.replace(/<\/?b>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
      const retry = await callTelegram(
        "sendMessage",
        { chat_id: chatId, text: plain, disable_web_page_preview: true },
        token,
        deps,
      );
      call = { ...retry, attempts: [...call.attempts, ...retry.attempts] };
    }

    const log = {
      label,
      ok: call.ok,
      status: call.status,
      error_code: call.errorCode,
      description: call.description,
      attempts: call.attempts,
    };
    if (call.ok) {
      console.log("TELEGRAM_SENT", JSON.stringify(log));
      return { sent: true };
    }
    console.error("TELEGRAM_ERROR", JSON.stringify(log));
    return call.status === null
      ? { sent: false, reason: "request_failed", detail: call.description ?? "unreachable" }
      : { sent: false, reason: "api_error", detail: `${call.status}:${call.description ?? ""}` };
  } catch (error) {
    const detail = networkErrorCode(error);
    console.error("TELEGRAM_ERROR", label, "exception", detail);
    return { sent: false, reason: "request_failed", detail };
  }
}

export function escapeTelegramHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Constant-time check that a caller presented this server's own bot token. */
export async function isOwnBotToken(candidate: string, token: string | undefined): Promise<boolean> {
  if (!token || !candidate) return false;
  const digest = async (value: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([digest(candidate), digest(token)]);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}
