import { createHmac, timingSafeEqual } from "node:crypto";
import { CallStateSchema, type CallState, type Turn } from "./ivr";

// Twilio adapter for the phone line: TwiML out, signed webhooks in.
// Other providers (e.g. Exotel) need only another renderer like this one.

export function encodeState(st: CallState): string {
  return Buffer.from(JSON.stringify(st)).toString("base64url");
}

export function decodeState(s: string | null | undefined): CallState | null {
  if (!s || s.length > 400) return null;
  try {
    const r = CallStateSchema.safeParse(JSON.parse(Buffer.from(s, "base64url").toString("utf8")));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export interface TwimlOptions {
  /** Webhook path; the call state is added as ?s=… (relative URLs are allowed in TwiML). */
  action: string;
  voices?: { "en-IN"?: string; "hi-IN"?: string };
}

export function renderTwiml(turn: Turn, opts: TwimlOptions): string {
  const says = turn.say
    .map((l) => {
      const v = opts.voices?.[l.lang];
      return `<Say language="${l.lang}"${v ? ` voice="${xml(v)}"` : ""}>${xml(l.text)}</Say>`;
    })
    .join("");
  if (!turn.gather) return `<?xml version="1.0" encoding="UTF-8"?><Response>${says}<Hangup/></Response>`;
  const url = `${opts.action}?s=${encodeState(turn.state)}`;
  const lang = turn.state.lang === "hi" ? "hi-IN" : "en-IN";
  const keys = turn.gather === "key" ? `numDigits="1" timeout="7"` : `finishOnKey="#" timeout="12" speechTimeout="auto"`;
  return (
    `<?xml version="1.0" encoding="UTF-8"?><Response>` +
    `<Gather input="dtmf speech" ${keys} language="${lang}" action="${xml(url)}" method="POST">${says}</Gather>` +
    `<Redirect method="POST">${xml(`${url}&silence=1`)}</Redirect>` +
    `</Response>`
  );
}

/**
 * Twilio request signature: base64(HMAC-SHA1(authToken, url + each POST
 * parameter name and value, sorted by name)). Rejects anything forged.
 */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  return createHmac("sha1", authToken).update(data, "utf8").digest("base64");
}

export function verifyTwilio(authToken: string, url: string, params: Record<string, string>, signature: string | null): boolean {
  if (!signature) return false;
  const want = Buffer.from(twilioSignature(authToken, url, params));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}
