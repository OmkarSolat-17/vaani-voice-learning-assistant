// Spoken rewards questions, shared by the page voice bar and the lesson voice
// loop: "my streak", "my badges", "weekly challenge", "certificate",
// "my rewards", in English, Hindi and Gujarati (typed or spoken).

import { normIndic } from "@/lib/i18n/indic";

export type RewardsCommand = "streak" | "badges" | "challenge" | "certificate" | "rewards";

const norm = (t: string) =>
  normIndic(t.toLowerCase())
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:vaani|hey vaani|ok vaani)\s+/, "");

const PATTERNS: [RewardsCommand, RegExp][] = [
  [
    "streak",
    /^(?:(?:what s |what is |tell me |show |show me )?(?:my )?(?:daily )?streak|how many days in a row|days in a row|meri streak|mera streak|maari streak|मेरी स्ट्रीक|स्ट्रीक|लगातार कितने दिन|મારી સ્ટ્રીક|સ્ટ્રીક|સતત કેટલા દિવસ)$/,
  ],
  [
    "badges",
    /^(?:(?:what are |tell me |show |show me |list |read )?(?:my |the )?badges?|which badges (?:do i have|have i got|have i earned)|mere badge|mere badges|maara badge|मेरे बैज|बैज|मेरे बेज|મારા બેજ|બેજ|મારા બૅજ)$/,
  ],
  [
    "challenge",
    /^(?:(?:what s |what is |tell me |show |show me )?(?:the |my |this week s )?(?:weekly |week s )?challenge|weekly challenge|is hafte ka challenge|aa athvadiyanu challenge|इस हफ्ते का चैलेंज|इस हफ़्ते का चैलेंज|साप्ताहिक चुनौती|चैलेंज|આ અઠવાડિયાનું ચેલેન્જ|ચેલેન્જ|સાપ્તાહિક પડકાર)$/,
  ],
  [
    "certificate",
    /^(?:(?:read |hear |give me |show |show me |get |download )?(?:my |the )?certificates?|praman patra|pramanpatra|मेरा प्रमाणपत्र|प्रमाणपत्र|सर्टिफिकेट|मेरा सर्टिफिकेट|મારું પ્રમાણપત્ર|પ્રમાણપત્ર|સર્ટિફિકેટ)$/,
  ],
  [
    "rewards",
    /^(?:(?:my |show |show me |tell me )?(?:my )?(?:rewards|achievements|awards)|मेरे इनाम|इनाम|पुरस्कार|મારા ઇનામ|ઇનામ|પુરસ્કાર)$/,
  ],
];

export function parseRewardsCommand(input: string): RewardsCommand | null {
  const t = norm(input);
  if (!t) return null;
  for (const [kind, re] of PATTERNS) if (re.test(t)) return kind;
  return null;
}
