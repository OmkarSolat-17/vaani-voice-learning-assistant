import { createRateLimiter } from "@/lib/tutor/rateLimit";
import { createSessionStore, createWhatsAppHandler, whatsappConfig } from "@/lib/whatsapp/handler";

// WhatsApp voice-note tutor (see docs/PHONE.md). Off (404) unless
// WHATSAPP_ENABLED=1 and TWILIO_AUTH_TOKEN are set; Twilio-signed requests only.

export const POST = createWhatsAppHandler({
  getConfig: () => whatsappConfig(process.env),
  limiter: createRateLimiter({ capacity: 30, refillPerMinute: 10 }),
  sessions: createSessionStore(),
  fetchImpl: (url, init) => fetch(url, init),
});
