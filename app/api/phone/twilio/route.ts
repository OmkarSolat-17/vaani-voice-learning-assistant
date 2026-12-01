import { createVoiceHandler, phoneConfig } from "@/lib/phone/handler";
import { createRateLimiter } from "@/lib/tutor/rateLimit";

// Voice webhook for the "missed call to learn" practice line (see docs/PHONE.md).
// Off (404) unless TWILIO_AUTH_TOKEN is set; every request must carry a valid
// Twilio signature. The call state lives in the signed webhook URL.

const limiter = createRateLimiter({ capacity: 120, refillPerMinute: 30 });

export const POST = createVoiceHandler({ getConfig: () => phoneConfig(process.env), limiter });
