import { after } from "next/server";
import { createMissedCallHandler, phoneConfig } from "@/lib/phone/handler";
import { createRateLimiter } from "@/lib/tutor/rateLimit";

// "Missed call to learn": reject the call (free for the student), then call back.
// Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER and PHONE_PUBLIC_URL.

const perNumber = createRateLimiter({ capacity: 3, refillPerMinute: 3 / 60 }); // 3 an hour
const dailyCap = Number(process.env.PHONE_DAILY_CALLBACKS) || 200;
const global = createRateLimiter({ capacity: dailyCap, refillPerMinute: dailyCap / 1440 });

export const POST = createMissedCallHandler({
  getConfig: () => phoneConfig(process.env),
  perNumber,
  global,
  fetchImpl: (url, init) => fetch(url, init),
  schedule: (work) => after(work),
});
