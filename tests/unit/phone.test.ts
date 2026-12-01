import { describe, expect, it, vi } from "vitest";
import {
  callQuestion,
  callTurn,
  keypadFriendly,
  keypadToAnswer,
  MAX_SILENCE,
  PHONE_TOPICS,
  QUESTIONS_PER_CALL,
  spoken,
  startCall,
  type Turn,
} from "@/lib/phone/ivr";
import { decodeState, encodeState, renderTwiml, twilioSignature, verifyTwilio } from "@/lib/phone/twiml";
import { callerKey, createMissedCallHandler, createVoiceHandler, phoneConfig, type PhoneConfig } from "@/lib/phone/handler";
import { createRateLimiter } from "@/lib/tutor/rateLimit";

const text = (t: Turn) => t.say.map((l) => l.text).join(" ");
const keysFor = (expected: string) => expected.replace(/[:/]/g, "**").replace(/\./g, "*");

function intoTopic(topic: number, seed = 42): Turn {
  return callTurn(startCall(seed).state, { digits: PHONE_TOPICS[topic].key });
}

describe("phone line: questions", () => {
  it("every topic gives keypad-answerable, reproducible questions", () => {
    for (let topic = 0; topic < PHONE_TOPICS.length; topic++) {
      for (let seed = 0; seed < 30; seed++) {
        for (let i = 0; i < QUESTIONS_PER_CALL; i++) {
          const q = callQuestion(topic, seed, i);
          expect(keypadFriendly(q)).toBe(true);
          expect(callQuestion(topic, seed, i)).toEqual(q);
        }
      }
    }
  });

  it("a call does not just repeat one question", () => {
    const prompts = new Set(Array.from({ length: QUESTIONS_PER_CALL }, (_, i) => callQuestion(1, 9, i).prompt));
    expect(prompts.size).toBeGreaterThan(2);
  });

  it("maps keypad keys to answers: star = point, two stars = over / to", () => {
    const frac = { expected: "3/4" } as Parameters<typeof keypadToAnswer>[1];
    const ratio = { expected: "2:3" } as Parameters<typeof keypadToAnswer>[1];
    expect(keypadToAnswer("3**4", frac)).toBe("3/4");
    expect(keypadToAnswer("2**3", ratio)).toBe("2:3");
    expect(keypadToAnswer("0*75", frac)).toBe("0.75");
    expect(keypadToAnswer("12#", frac)).toBe("12");
  });

  it("says answers in words, never symbols", () => {
    expect(spoken("3/4")).toBe("3 over 4");
    expect(spoken("2:3")).toBe("2 to 3");
    expect(spoken("0.75")).toBe("0 point 75");
  });
});

describe("phone line: the call", () => {
  it("welcomes, offers the topics and collects one key", () => {
    const t = startCall(1);
    expect(t.gather).toBe("key");
    expect(text(t)).toMatch(/VaaNi/);
    expect(text(t)).toMatch(/press 1[^]*press 2[^]*press 3[^]*press 4/);
  });

  it("a full call with every answer right scores 5 of 5", () => {
    let t = intoTopic(2);
    expect(text(t)).toMatch(/Ratio and proportion/);
    expect(text(t)).toMatch(/press hash/i);
    for (let i = 0; i < QUESTIONS_PER_CALL; i++) {
      const q = callQuestion(t.state.topic, t.state.seed, t.state.i);
      expect(text(t)).toContain(q.prompt);
      t = callTurn(t.state, { digits: keysFor(q.expected) });
      expect(text(t)).toMatch(/Correct/);
    }
    expect(t.state.step).toBe("end");
    expect(text(t)).toMatch(/5 of 5/);
    expect(text(t)).toMatch(/Excellent/);
  });

  it("a wrong answer gets a hint and a second try, then the explanation", () => {
    let t = intoTopic(0);
    const q = callQuestion(t.state.topic, t.state.seed, 0);
    t = callTurn(t.state, { digits: "99999" });
    expect(t.state.i).toBe(0);
    expect(t.state.tries).toBe(1);
    expect(text(t)).toMatch(/You entered 99999[^]*Not quite[^]*Try again/);
    t = callTurn(t.state, { digits: "99998" });
    expect(t.state.i).toBe(1);
    expect(t.state.score).toBe(0);
    expect(text(t)).toContain(`The answer is ${spoken(q.expected)}`);
    expect(text(t)).toContain(q.explanation);
  });

  it("hash alone repeats the question; star-hash gives a hint", () => {
    const t = intoTopic(1);
    const q = callQuestion(t.state.topic, t.state.seed, 0);
    const again = callTurn(t.state, { digits: "" });
    expect(text(again)).toContain(q.prompt);
    expect(again.state.i).toBe(0);
    const hint = callTurn(t.state, { digits: "*" });
    expect(text(hint)).toMatch(/^Hint:/);
    expect(hint.state.tries).toBe(0);
  });

  it("accepts a spoken answer as well as keys", () => {
    const t = intoTopic(3);
    const q = callQuestion(t.state.topic, t.state.seed, 0);
    const r = callTurn(t.state, { speech: `It is ${q.expected}` });
    expect(r.state.score).toBe(1);
  });

  it("chooses a topic by voice too", () => {
    const t = callTurn(startCall(3).state, { speech: "percentages please" });
    expect(t.state.step).toBe("question");
    expect(t.state.topic).toBe(1);
  });

  it("an unknown key repeats the menu politely", () => {
    const t = callTurn(startCall(3).state, { digits: "8" });
    expect(t.state.step).toBe("menu");
    expect(text(t)).toMatch(/not on the menu/);
  });

  it("offers all 7 lessons: 7 starts area and volume", () => {
    const t = callTurn(startCall(3).state, { digits: "7" });
    expect(t.state.step).toBe("question");
    expect(PHONE_TOPICS[t.state.topic].lessonId).toBe("math-mensuration");
    expect(text(startCall(3))).toMatch(/Area and volume, press 7\./);
  });

  it("9 switches the instructions to Hindi (questions stay English)", () => {
    const hi = callTurn(startCall(3).state, { digits: "9" });
    expect(hi.state.lang).toBe("hi");
    expect(hi.say.every((l) => l.lang === "hi-IN")).toBe(true);
    const q = callTurn(hi.state, { digits: "1" });
    expect(q.say.some((l) => l.lang === "hi-IN" && /सवाल/.test(l.text))).toBe(true);
    expect(q.say.at(-1)?.lang).toBe("en-IN");
    const back = callTurn(hi.state, { digits: "9" });
    expect(back.state.lang).toBe("en");
  });

  it("hangs up after repeated silence", () => {
    let t = intoTopic(0);
    for (let k = 1; k < MAX_SILENCE; k++) {
      t = callTurn(t.state, { silence: true });
      expect(text(t)).toMatch(/still there/);
      expect(t.gather).toBe("answer");
    }
    t = callTurn(t.state, { silence: true });
    expect(t.gather).toBeNull();
  });

  it("after the score: 1 practises again with new questions, 2 goes to the menu", () => {
    let t = intoTopic(2);
    for (let i = 0; i < QUESTIONS_PER_CALL * 2; i++) t = callTurn(t.state, { digits: "99999" }); // two wrong tries each
    expect(t.state.step).toBe("end");
    expect(text(t)).toMatch(/0 of 5/);
    const again = callTurn(t.state, { digits: "1" });
    expect(again.state.step).toBe("question");
    expect(again.state.seed).not.toBe(t.state.seed);
    expect(again.state.score).toBe(0);
    expect(callTurn(t.state, { digits: "2" }).state.step).toBe("menu");
    expect(callTurn(t.state, { digits: "5" }).gather).toBeNull();
  });
});

describe("phone line: state and TwiML", () => {
  it("round-trips the state through the URL and rejects tampering", () => {
    const st = intoTopic(1).state;
    expect(decodeState(encodeState(st))).toEqual(st);
    expect(decodeState("not-base64!")).toBeNull();
    const bad = Buffer.from(JSON.stringify({ ...st, score: 99 })).toString("base64url");
    expect(decodeState(bad)).toBeNull();
    expect(decodeState(null)).toBeNull();
  });

  it("renders a Gather with the next state, and escapes text", () => {
    const t = intoTopic(0);
    const xml = renderTwiml({ ...t, say: [{ text: "3 < 4 & \"ok\"", lang: "en-IN" }] }, { action: "/api/phone/twilio" });
    expect(xml).toContain('<Gather input="dtmf speech" finishOnKey="#"');
    expect(xml).toContain("3 &lt; 4 &amp; &quot;ok&quot;");
    expect(xml).toContain(`action="/api/phone/twilio?s=${encodeState(t.state)}"`);
    expect(xml).toContain("&amp;silence=1</Redirect>");
    const menu = renderTwiml(startCall(1), { action: "/x", voices: { "en-IN": "Polly.Aditi" } });
    expect(menu).toContain('numDigits="1"');
    expect(menu).toContain('voice="Polly.Aditi"');
    const bye = renderTwiml({ ...t, gather: null }, { action: "/x" });
    expect(bye).toContain("<Hangup/>");
    expect(bye).not.toContain("<Gather");
  });

  it("matches Twilio's published request-signature example", () => {
    const params = { CallSid: "CA1234567890ABCDE", Caller: "+14158675309", Digits: "1234", From: "+14158675309", To: "+18005551212" };
    const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
    expect(twilioSignature("12345", url, params)).toBe("RSOYDt4T1cUTdK1PDd93/VVr8B8=");
    expect(verifyTwilio("12345", url, params, "RSOYDt4T1cUTdK1PDd93/VVr8B8=")).toBe(true);
    expect(verifyTwilio("12345", url, { ...params, Digits: "9" }, "RSOYDt4T1cUTdK1PDd93/VVr8B8=")).toBe(false);
    expect(verifyTwilio("12345", url, params, null)).toBe(false);
  });
});

// ---------- webhook handlers (mock Twilio: signed form posts) ----------

const CFG: PhoneConfig = {
  authToken: "test-token",
  accountSid: "AC123",
  from: "+911234567890",
  publicUrl: "https://vaani.example",
  allowedPrefix: "+91",
  defaultLang: "en",
  voices: {},
};

function twilioPost(path: string, params: Record<string, string>, token = CFG.authToken): Request {
  const sig = twilioSignature(token, CFG.publicUrl + path, params);
  return new Request(`http://internal:3000${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sig },
    body: new URLSearchParams(params),
  });
}

describe("phone line: webhooks", () => {
  it("is off (404) unless TWILIO_AUTH_TOKEN is set", async () => {
    expect(phoneConfig({})).toBeNull();
    expect(phoneConfig({ TWILIO_AUTH_TOKEN: "x", PHONE_DEFAULT_LANG: "hi" })?.defaultLang).toBe("hi");
    const h = createVoiceHandler({ getConfig: () => null, limiter: createRateLimiter({ capacity: 5, refillPerMinute: 1 }) });
    expect((await h(twilioPost("/api/phone/twilio", { From: "+919" }))).status).toBe(404);
  });

  it("rejects unsigned or forged requests", async () => {
    const h = createVoiceHandler({ getConfig: () => CFG, limiter: createRateLimiter({ capacity: 5, refillPerMinute: 1 }) });
    expect((await h(twilioPost("/api/phone/twilio", { From: "+919" }, "wrong-token"))).status).toBe(403);
  });

  it("runs a call turn by turn through signed webhooks", async () => {
    const h = createVoiceHandler({ getConfig: () => CFG, limiter: createRateLimiter({ capacity: 50, refillPerMinute: 1 }) });
    const first = await h(twilioPost("/api/phone/twilio", { CallSid: "CA1", From: "+919876543210" }));
    expect(first.status).toBe(200);
    expect(first.headers.get("content-type")).toMatch(/text\/xml/);
    const body = await first.text();
    expect(body).toMatch(/press 1/);
    const next = body.match(/action="([^"]+)"/)![1].replace(/&amp;/g, "&");
    const second = await (await h(twilioPost(next, { CallSid: "CA1", From: "+919876543210", Digits: "2" }))).text();
    expect(second).toMatch(/Percentages\.[^]*Question 1 of 5/);
    const silent = second.match(/<Redirect method="POST">([^<]+)</)![1].replace(/&amp;/g, "&");
    expect(await (await h(twilioPost(silent, { CallSid: "CA1", From: "+919876543210" }))).text()).toMatch(/still there/);
  });

  it("rate-limits a caller", async () => {
    const h = createVoiceHandler({ getConfig: () => CFG, limiter: createRateLimiter({ capacity: 1, refillPerMinute: 0.01 }) });
    await h(twilioPost("/api/phone/twilio", { From: "+919000000001" }));
    expect(await (await h(twilioPost("/api/phone/twilio", { From: "+919000000001" }))).text()).toMatch(/busy/);
  });

  it("missed call: rejects for free, then calls back once within limits", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 201 }));
    const jobs: Array<() => Promise<void>> = [];
    const h = createMissedCallHandler({
      getConfig: () => CFG,
      perNumber: createRateLimiter({ capacity: 1, refillPerMinute: 0.001 }),
      global: createRateLimiter({ capacity: 10, refillPerMinute: 0.01 }),
      fetchImpl,
      schedule: (w) => jobs.push(w),
    });
    const res = await h(twilioPost("/api/phone/missed-call", { From: "+919876543210" }));
    expect(await res.text()).toContain('<Reject reason="busy"/>');
    await Promise.all(jobs.map((j) => j()));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC123/Calls.json");
    const sent = new URLSearchParams(init.body as URLSearchParams);
    expect(sent.get("To")).toBe("+919876543210");
    expect(sent.get("Url")).toBe("https://vaani.example/api/phone/twilio");

    await h(twilioPost("/api/phone/missed-call", { From: "+919876543210" })); // over the per-number limit
    await h(twilioPost("/api/phone/missed-call", { From: "+15551234567" })); // not an allowed prefix
    await Promise.all(jobs.slice(1).map((j) => j()));
    expect(jobs).toHaveLength(1);
  });

  it("never keys limits on the phone number in clear", () => {
    expect(callerKey("+919876543210")).not.toContain("9876543210");
    expect(callerKey("+919876543210")).toHaveLength(32);
  });
});
