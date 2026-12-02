// "Talk freely": an optional conversation mode inside a lesson. While it is
// on, whatever the student says goes to the tutor as conversation (short
// replies that ask something back), not to the lesson's commands, and the
// microphone opens again after each reply. "Back to the lesson" ends it and
// returns to the exact step. Without the AI (offline, data saver, no key) the
// replies come from the lesson text.

import { normIndic } from "@/lib/i18n/indic";

export type TalkLang = "en" | "hi-IN" | "gu-IN";

const START = [
  /\b(?:talk freely|free talk|talk mode|let'?s (?:just )?talk|let us talk|can we (?:just )?talk|just talk|chat with (?:me|you)|let'?s chat)\b/i,
  /(?:खुलकर बात|खुल कर बात|बात करें|बात करते हैं|बातें करें|बात करो|baat kar(?:ein|en|te hain|o))/i,
  /(?:વાત કરીએ|વાતો કરીએ|મુક્ત રીતે વાત|ખુલ્લી વાત|vaat kariye|vat kariye)/i,
];

const STOP = [
  /\b(?:stop talking|back to (?:the )?lesson|go back to (?:the )?lesson|end (?:the )?(?:chat|talk)|stop (?:the )?(?:chat|talk)|exit talk|talk mode off|continue (?:the )?lesson)\b/i,
  /(?:पाठ पर वापस|पाठ पे वापस|बात बंद|बातचीत बंद|पाठ जारी)/i,
  /(?:પાઠ પર પાછા|પાઠમાં પાછા|વાત બંધ|પાઠ ચાલુ)/i,
];

/** "start" (with anything said after the phrase), "stop", or null. */
export function parseTalk(text: string): { kind: "start"; rest: string } | { kind: "stop" } | null {
  const t = normIndic(text.trim());
  if (STOP.some((r) => r.test(t))) return { kind: "stop" };
  for (const r of START) {
    const m = r.exec(t);
    if (m) {
      const rest = (t.slice(0, m.index) + " " + t.slice(m.index + m[0].length))
        .replace(/^[\s,.!?।]*(?:about|on|regarding|के बारे में|વિશે)?\s*/i, "")
        .trim();
      return { kind: "start", rest: rest.length > 2 ? rest : "" };
    }
  }
  return null;
}

export function talkStartLine(lang: TalkLang, topic: string, canListen: boolean): string {
  const again = canListen;
  if (lang === "hi-IN")
    return `खुलकर बातचीत शुरू। ${topic} के बारे में कुछ भी पूछो, या बताओ तुम क्या सोचते हो। मैं जवाब दूँगी और तुमसे भी कुछ पूछूँगी।${again ? " हर जवाब के बाद मैं फिर से सुनूँगी।" : ""} खत्म करने के लिए बोलो, पाठ पर वापस।`;
  if (lang === "gu-IN")
    return `મુક્ત વાતચીત શરૂ. ${topic} વિશે કંઈ પણ પૂછો, અથવા કહો કે તમે શું વિચારો છો. હું જવાબ આપીશ અને તમને પણ કંઈક પૂછીશ.${again ? " દરેક જવાબ પછી હું ફરી સાંભળીશ." : ""} પૂરું કરવા બોલો, પાઠ પર પાછા.`;
  return `Talk freely is on. Ask me anything about ${topic}, or tell me what you think, and I'll reply and ask you something back.${again ? " I'll listen again after each reply." : ""} Say back to the lesson when you're done.`;
}

export function talkStopLine(lang: TalkLang): string {
  if (lang === "hi-IN") return "ठीक है, पाठ पर वापस।";
  if (lang === "gu-IN") return "સારું, પાઠ પર પાછા.";
  return "Okay, back to the lesson.";
}

/** Added after an answer from the lesson text (no AI), so the conversation can go on. */
export function talkOfflineFollowUp(lang: TalkLang): string {
  if (lang === "hi-IN") return "और क्या जानना चाहोगे? या बोलो, पाठ पर वापस।";
  if (lang === "gu-IN") return "બીજું શું જાણવું છે? અથવા બોલો, પાઠ પર પાછા.";
  return "What else would you like to talk about? Or say back to the lesson.";
}
