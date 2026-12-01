import { listLessons } from "@/lib/lessons/loader";
import { callerKey, phoneConfig, type Fetch, type Limiter } from "@/lib/phone/handler";
import { verifyTwilio } from "@/lib/phone/twiml";
import { waReply, type WaSession } from "./bot";

// Twilio WhatsApp webhook. OFF (404) unless WHATSAPP_ENABLED=1 and
// TWILIO_AUTH_TOKEN are set. Voice notes are downloaded, transcribed in
// memory and dropped: audio and transcripts are never stored or logged.

export interface WaConfig {
  authToken: string;
  accountSid?: string;
  publicUrl?: string;
  /** OpenAI-compatible /audio/transcriptions endpoint, e.g. Whisper. Unset = text only. */
  stt?: { url: string; key: string; model: string };
}

export function whatsappConfig(env: Record<string, string | undefined>): WaConfig | null {
  const phone = phoneConfig(env);
  if (!phone || env.WHATSAPP_ENABLED !== "1") return null;
  const key = env.WHATSAPP_STT_API_KEY?.trim();
  return {
    authToken: phone.authToken,
    accountSid: phone.accountSid,
    publicUrl: phone.publicUrl,
    stt: key
      ? {
          url: env.WHATSAPP_STT_URL?.trim() || "https://api.openai.com/v1/audio/transcriptions",
          key,
          model: env.WHATSAPP_STT_MODEL?.trim() || "whisper-1",
        }
      : undefined,
  };
}

/** Short-lived practice sessions in memory (lost on restart; fine for 5 questions). */
export function createSessionStore(opts: { ttlMs?: number; max?: number } = {}) {
  const ttl = opts.ttlMs ?? 2 * 60 * 60_000;
  const max = opts.max ?? 5_000;
  const map = new Map<string, { s: WaSession; at: number }>();
  return {
    get(k: string, now = Date.now()): WaSession | null {
      const e = map.get(k);
      if (!e || now - e.at > ttl) {
        map.delete(k);
        return null;
      }
      return e.s;
    },
    set(k: string, s: WaSession | null, now = Date.now()) {
      map.delete(k);
      if (!s) return;
      if (map.size >= max) map.delete(map.keys().next().value!);
      map.set(k, { s, at: now });
    },
    size: () => map.size,
  };
}
export type SessionStore = ReturnType<typeof createSessionStore>;

export const MAX_VOICE_BYTES = 5 * 1024 * 1024;

/** Download a Twilio media file and transcribe it. Null on any failure. */
export async function transcribeVoiceNote(
  cfg: WaConfig,
  mediaUrl: string,
  mime: string,
  fetchImpl: Fetch,
  lang?: string,
): Promise<string | null> {
  if (!cfg.stt) return null;
  // Only fetch Twilio's own media host: never an arbitrary URL (SSRF).
  let u: URL;
  try {
    u = new URL(mediaUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !/(^|\.)twilio\.com$/.test(u.hostname)) return null;
  const auth = cfg.accountSid ? { authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString("base64")}` } : undefined;
  const media = await fetchImpl(u.toString(), { headers: auth, signal: AbortSignal.timeout(5_000) });
  if (!media.ok) return null;
  const audio = await media.arrayBuffer();
  if (audio.byteLength === 0 || audio.byteLength > MAX_VOICE_BYTES) return null;
  const form = new FormData();
  form.append("file", new Blob([audio], { type: mime || "audio/ogg" }), "voice.ogg");
  form.append("model", cfg.stt.model);
  if (lang) form.append("language", lang);
  const res = await fetchImpl(cfg.stt.url, {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.stt.key}` },
    body: form,
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as { text?: unknown } | null;
  return typeof data?.text === "string" ? data.text.trim().slice(0, 500) : null;
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const messageTwiml = (text: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${xml(text.slice(0, 1500))}</Message></Response>`;
const reply = (text: string) =>
  new Response(messageTwiml(text), { headers: { "content-type": "text/xml; charset=utf-8", "cache-control": "no-store" } });

export function createWhatsAppHandler(deps: {
  getConfig: () => WaConfig | null;
  limiter: Limiter;
  sessions: SessionStore;
  fetchImpl: Fetch;
  seed?: () => number;
}) {
  return async function POST(req: Request): Promise<Response> {
    const cfg = deps.getConfig();
    if (!cfg) return new Response("Not found", { status: 404 });
    if (!(req.headers.get("content-type") ?? "").includes("application/x-www-form-urlencoded")) return new Response("Forbidden", { status: 403 });
    const body = await req.text();
    if (body.length > 20_000) return new Response("Too large", { status: 413 });
    const params = Object.fromEntries(new URLSearchParams(body));
    const u = new URL(req.url);
    const url = cfg.publicUrl ? cfg.publicUrl + u.pathname + u.search : req.url;
    if (!verifyTwilio(cfg.authToken, url, params, req.headers.get("x-twilio-signature"))) return new Response("Forbidden", { status: 403 });

    const who = callerKey(params.From ?? "unknown");
    if (!deps.limiter.check(who).ok) return reply("Too many messages. Please wait a minute and try again.");

    let text = (params.Body ?? "").trim();
    let fromVoice = false;
    const mime = params.MediaContentType0 ?? "";
    if (!text && Number(params.NumMedia ?? 0) > 0 && mime.startsWith("audio/")) {
      fromVoice = true;
      if (!cfg.stt) return reply("Voice notes are not switched on for this VaaNi number yet. Please type your message.");
      try {
        text = (await transcribeVoiceNote(cfg, params.MediaUrl0 ?? "", mime, deps.fetchImpl)) ?? "";
      } catch {
        console.warn("[whatsapp] transcription failed");
        text = "";
      }
    }
    const r = waReply(deps.sessions.get(who), { text, fromVoice }, listLessons(), deps.seed?.() ?? Math.floor(Math.random() * 2 ** 31));
    deps.sessions.set(who, r.session);
    return reply(r.text);
  };
}
