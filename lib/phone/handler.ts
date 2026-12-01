import { createHash } from "node:crypto";
import { callTurn, startCall, type PhoneLang } from "./ivr";
import { decodeState, renderTwiml, verifyTwilio } from "./twiml";

// Server-only webhook handlers for the phone line. The line is OFF unless
// TWILIO_AUTH_TOKEN is set: without it every route answers 404, so a fresh
// deploy never exposes an unauthenticated voice endpoint.

export interface PhoneConfig {
  authToken: string;
  accountSid?: string;
  /** Our Twilio number, used as caller ID for missed-call callbacks. */
  from?: string;
  /** Public https origin Twilio calls (needed for callbacks and when behind a proxy). */
  publicUrl?: string;
  /** Only call back numbers with this prefix (default +91). */
  allowedPrefix: string;
  defaultLang: PhoneLang;
  voices: { "en-IN"?: string; "hi-IN"?: string };
}

export function phoneConfig(env: Record<string, string | undefined>): PhoneConfig | null {
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  if (!authToken) return null;
  return {
    authToken,
    accountSid: env.TWILIO_ACCOUNT_SID?.trim() || undefined,
    from: env.TWILIO_PHONE_NUMBER?.trim() || undefined,
    publicUrl: env.PHONE_PUBLIC_URL?.trim().replace(/\/$/, "") || undefined,
    allowedPrefix: env.PHONE_ALLOWED_PREFIX?.trim() || "+91",
    defaultLang: env.PHONE_DEFAULT_LANG === "hi" ? "hi" : "en",
    voices: { "en-IN": env.PHONE_VOICE_EN || undefined, "hi-IN": env.PHONE_VOICE_HI || undefined },
  };
}

export interface Limiter {
  check(key: string, now?: number): { ok: boolean; retryAfterSeconds: number };
}

const NOT_FOUND = () => new Response("Not found", { status: 404 });
const twiml = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/xml; charset=utf-8", "cache-control": "no-store" } });
const SORRY = `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="en-IN">Sorry, the practice line is busy. Please try again later.</Say><Hangup/></Response>`;

/** Phone numbers are never stored or logged in clear: rate limits key on a hash. */
export const callerKey = (n: string) => createHash("sha256").update(`vaani:${n}`).digest("hex").slice(0, 32);

/** The URL Twilio signed: the public URL when behind a proxy, else the request URL. */
function signedUrl(req: Request, cfg: PhoneConfig): string {
  if (!cfg.publicUrl) return req.url;
  const u = new URL(req.url);
  return cfg.publicUrl + u.pathname + u.search;
}

async function verifiedForm(req: Request, cfg: PhoneConfig): Promise<Record<string, string> | null> {
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.includes("application/x-www-form-urlencoded")) return null;
  const text = await req.text();
  if (text.length > 20_000) return null;
  const params = Object.fromEntries(new URLSearchParams(text));
  return verifyTwilio(cfg.authToken, signedUrl(req, cfg), params, req.headers.get("x-twilio-signature")) ? params : null;
}

/** POST /api/phone/twilio — the voice webhook for every turn of a call. */
export function createVoiceHandler(deps: { getConfig: () => PhoneConfig | null; limiter: Limiter }) {
  return async function POST(req: Request): Promise<Response> {
    const cfg = deps.getConfig();
    if (!cfg) return NOT_FOUND();
    const form = await verifiedForm(req, cfg);
    if (!form) return new Response("Forbidden", { status: 403 });
    const caller = form.From || form.Caller || "unknown";
    if (!deps.limiter.check(callerKey(caller)).ok) return twiml(SORRY);

    const url = new URL(req.url);
    const action = url.pathname;
    const prev = decodeState(url.searchParams.get("s"));
    let turn;
    if (!prev) {
      const seed = parseInt(createHash("sha256").update(form.CallSid ?? String(Date.now())).digest("hex").slice(0, 7), 16);
      turn = startCall(seed, cfg.defaultLang);
    } else if (url.searchParams.get("silence") === "1") {
      turn = callTurn(prev, { silence: true });
    } else {
      turn = callTurn(prev, {
        digits: (form.Digits ?? "").slice(0, 20),
        speech: (form.SpeechResult ?? "").slice(0, 200),
      });
    }
    return twiml(renderTwiml(turn, { action, voices: cfg.voices }));
  };
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Ask Twilio to call the student back: the student pays nothing. */
export async function placeCallback(cfg: PhoneConfig, to: string, fetchImpl: Fetch): Promise<boolean> {
  if (!cfg.accountSid || !cfg.from || !cfg.publicUrl) return false;
  const body = new URLSearchParams({ To: to, From: cfg.from, Url: `${cfg.publicUrl}/api/phone/twilio`, Method: "POST" });
  const res = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.accountSid)}/Calls.json`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  });
  return res.ok;
}

/**
 * POST /api/phone/missed-call — "missed call to learn". The incoming call is
 * rejected (busy), so the caller is not charged, and VaaNi calls them back.
 * Callbacks cost money, so they are limited per number and per day overall.
 */
export function createMissedCallHandler(deps: {
  getConfig: () => PhoneConfig | null;
  perNumber: Limiter;
  global: Limiter;
  fetchImpl: Fetch;
  /** Run work after the response is sent (Next's `after` in the route). */
  schedule: (work: () => Promise<void>) => void;
}) {
  return async function POST(req: Request): Promise<Response> {
    const cfg = deps.getConfig();
    if (!cfg || !cfg.accountSid || !cfg.from || !cfg.publicUrl) return NOT_FOUND();
    const form = await verifiedForm(req, cfg);
    if (!form) return new Response("Forbidden", { status: 403 });
    const from = form.From ?? "";
    const ok =
      /^\+\d{8,15}$/.test(from) &&
      from.startsWith(cfg.allowedPrefix) &&
      deps.perNumber.check(callerKey(from)).ok &&
      deps.global.check("all").ok;
    if (ok) {
      deps.schedule(async () => {
        try {
          await placeCallback(cfg, from, deps.fetchImpl);
        } catch {
          // Never log the number; a failed callback just means no call back.
          console.warn("[phone] callback failed");
        }
      });
    }
    return twiml(`<?xml version="1.0" encoding="UTF-8"?><Response><Reject reason="busy"/></Response>`);
  };
}
