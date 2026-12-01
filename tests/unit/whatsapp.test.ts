import { describe, expect, it, vi } from "vitest";
import { listLessons } from "@/lib/lessons/loader";
import { bestLesson, practiceQuestion, waReply, WA_QUESTIONS, type WaSession } from "@/lib/whatsapp/bot";
import { createSessionStore, createWhatsAppHandler, messageTwiml, transcribeVoiceNote, whatsappConfig, type WaConfig } from "@/lib/whatsapp/handler";
import { twilioSignature } from "@/lib/phone/twiml";
import { createRateLimiter } from "@/lib/tutor/rateLimit";

const lessons = listLessons();
const run = (s: WaSession | null, text: string, fromVoice = false) => waReply(s, { text, fromVoice }, lessons, 11);

describe("WhatsApp tutor: conversation", () => {
  it("greets with the menu, in Hindi when written in Hindi", () => {
    expect(run(null, "hi").text).toMatch(/1 fractions and decimals, 2 percentages/);
    expect(run(null, "नमस्ते").text).toMatch(/वाणी/);
  });

  it("starts practice from a number or from words", () => {
    const a = run(null, "2");
    expect(a.session?.topic).toBe(1);
    expect(a.text).toMatch(/Question 1 of 5/);
    expect(run(null, "practise ratio please").session?.topic).toBe(2);
    expect(run(null, "प्रतिशत का अभ्यास").session?.topic).toBe(1);
  });

  it("grades a full practice and reports the score", () => {
    let r = run(null, "4");
    for (let i = 0; i < WA_QUESTIONS; i++) {
      const q = practiceQuestion(r.session!.topic, r.session!.seed, r.session!.i);
      r = run(r.session, q.expected);
    }
    expect(r.session).toBeNull();
    expect(r.text).toMatch(/You got 5 of 5 right/);
  });

  it("gives a hint and a second try, then the answer and why", () => {
    let r = run(null, "3");
    const q = practiceQuestion(r.session!.topic, r.session!.seed, 0);
    r = run(r.session, "banana");
    expect(r.text).toMatch(/Not quite[^]*Try once more/);
    expect(r.session?.tries).toBe(1);
    r = run(r.session, "banana");
    expect(r.text).toContain(q.explanation);
    expect(r.session?.i).toBe(1);
  });

  it("supports hint, skip, repeat and stop", () => {
    const s = run(null, "1").session!;
    expect(run(s, "hint").text).toMatch(/^Hint:/);
    expect(run(s, "skip").session?.i).toBe(1);
    expect(run(s, "repeat").text).toMatch(/Question 1 of 5/);
    const stop = run(s, "stop");
    expect(stop.session).toBeNull();
    expect(stop.text).toMatch(/Stopped/);
  });

  it("shows what it heard from a voice note, so a mishearing is visible", () => {
    const r = run(null, "what is a ratio", true);
    expect(r.text).toMatch(/^I heard: "what is a ratio"/);
    expect(run(null, "", true).text).toMatch(/could not understand that voice note/);
  });

  it("answers questions only from the right lesson", () => {
    expect(bestLesson("what is a ratio", lessons).id).toBe("math-ratio-proportion");
    expect(bestLesson("how do I find a discount", lessons).id).toBe("math-profit-loss-discount");
    const r = run(null, "what is a ratio?");
    expect(r.text).toMatch(/ratio/i);
    expect(r.text).toMatch(/From the lesson:/);
    expect(r.session).toBeNull();
  });

  it("answers 'what is ...' with the concept's simple explanation", () => {
    expect(run(null, "what is a ratio?").text).toMatch(/^A ratio says how many/);
    expect(run(null, "प्रतिशत क्या है").text).toMatch(/out of 100/);
  });

  it("never uses emoji (screen readers read them out at length)", () => {
    const texts = [run(null, "hi").text, run(null, "2").text, run(null, "नमस्ते").text];
    for (const t of texts) expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe("WhatsApp tutor: sessions and transcription", () => {
  it("expires sessions and bounds memory", () => {
    const st = createSessionStore({ ttlMs: 1000, max: 2 });
    const s = { topic: 0, seed: 1, i: 0, score: 0, tries: 0 };
    st.set("a", s, 0);
    expect(st.get("a", 500)).toEqual(s);
    expect(st.get("a", 2000)).toBeNull();
    st.set("a", s);
    st.set("b", s);
    st.set("c", s);
    expect(st.size()).toBe(2);
    st.set("c", null);
    expect(st.get("c")).toBeNull();
  });

  const CFG: WaConfig = { authToken: "t", accountSid: "AC1", publicUrl: "https://vaani.example", stt: { url: "https://stt.example/v1/audio/transcriptions", key: "k", model: "whisper-1" } };

  it("only downloads audio from Twilio, then transcribes it", async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.includes("twilio.com") ? new Response(new Uint8Array([1, 2, 3])) : Response.json({ text: " 25 percent " }),
    );
    expect(await transcribeVoiceNote(CFG, "https://api.twilio.com/2010-04-01/Accounts/AC1/Media/ME1", "audio/ogg", fetchImpl)).toBe("25 percent");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(await transcribeVoiceNote(CFG, "https://evil.example/a.ogg", "audio/ogg", fetchImpl)).toBeNull();
    expect(await transcribeVoiceNote(CFG, "http://169.254.169.254/latest", "audio/ogg", fetchImpl)).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(await transcribeVoiceNote({ ...CFG, stt: undefined }, "https://api.twilio.com/x", "audio/ogg", fetchImpl)).toBeNull();
  });

  it("is off unless WHATSAPP_ENABLED=1 and a Twilio token are set", () => {
    expect(whatsappConfig({ TWILIO_AUTH_TOKEN: "t" })).toBeNull();
    expect(whatsappConfig({ WHATSAPP_ENABLED: "1" })).toBeNull();
    const c = whatsappConfig({ WHATSAPP_ENABLED: "1", TWILIO_AUTH_TOKEN: "t" });
    expect(c?.stt).toBeUndefined();
    expect(whatsappConfig({ WHATSAPP_ENABLED: "1", TWILIO_AUTH_TOKEN: "t", WHATSAPP_STT_API_KEY: "k" })?.stt?.model).toBe("whisper-1");
  });

  it("escapes reply text in TwiML", () => {
    expect(messageTwiml("3 < 4 & 5")).toContain("<Message>3 &lt; 4 &amp; 5</Message>");
  });
});

describe("WhatsApp tutor: webhook", () => {
  const CFG: WaConfig = { authToken: "tok", accountSid: "AC1", publicUrl: "https://vaani.example" };
  const post = (params: Record<string, string>, token = "tok") =>
    new Request("http://internal/api/whatsapp/twilio", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-twilio-signature": twilioSignature(token, "https://vaani.example/api/whatsapp/twilio", params),
      },
      body: new URLSearchParams(params),
    });
  const make = (cfg: WaConfig | null, fetchImpl = vi.fn(async () => new Response(""))) =>
    createWhatsAppHandler({
      getConfig: () => cfg,
      limiter: createRateLimiter({ capacity: 20, refillPerMinute: 1 }),
      sessions: createSessionStore(),
      fetchImpl,
      seed: () => 5,
    });

  it("404 when off, 403 when forged", async () => {
    expect((await make(null)(post({ From: "whatsapp:+91" }))).status).toBe(404);
    expect((await make(CFG)(post({ From: "whatsapp:+91" }, "bad"))).status).toBe(403);
  });

  it("keeps a practice session across messages from the same number", async () => {
    const h = make(CFG);
    const from = "whatsapp:+919876543210";
    const first = await (await h(post({ From: from, Body: "2" }))).text();
    expect(first).toMatch(/Question 1 of 5/);
    const q = practiceQuestion(1, 5, 0);
    const second = await (await h(post({ From: from, Body: q.expected }))).text();
    expect(second).toMatch(/Question 2 of 5/);
    const other = await (await h(post({ From: "whatsapp:+911111111111", Body: q.expected }))).text();
    expect(other).not.toMatch(/Question 2 of 5/);
  });

  it("asks for text when voice notes are not switched on", async () => {
    const r = await (await make(CFG)(post({ From: "whatsapp:+91", NumMedia: "1", MediaContentType0: "audio/ogg", MediaUrl0: "https://api.twilio.com/m" }))).text();
    expect(r).toMatch(/Voice notes are not switched on/);
  });

  it("answers a voice note through the transcriber", async () => {
    const fetchImpl = vi.fn(async (url: string) => (url.includes("twilio.com") ? new Response(new Uint8Array([1])) : Response.json({ text: "hello" })));
    const h = make({ ...CFG, stt: { url: "https://stt.example/t", key: "k", model: "m" } }, fetchImpl);
    const r = await (await h(post({ From: "whatsapp:+91", NumMedia: "1", MediaContentType0: "audio/ogg", MediaUrl0: "https://api.twilio.com/m" }))).text();
    expect(r).toMatch(/I heard: &quot;hello&quot;|I heard: "hello"/);
    expect(r).toMatch(/1 fractions and decimals/);
  });
});

describe("WhatsApp topics follow the lesson list", () => {
  it("the welcome names every phone topic, and 'send 1 to N' matches", async () => {
    const { PHONE_TOPICS } = await import("@/lib/phone/ivr");
    const src = (await import("node:fs")).readFileSync("lib/whatsapp/bot.ts", "utf8");
    for (const t of PHONE_TOPICS) expect(src).toContain(`${t.key} ${t.en}`);
    expect(src).not.toMatch(/1 to 4\b/);
  });
});
