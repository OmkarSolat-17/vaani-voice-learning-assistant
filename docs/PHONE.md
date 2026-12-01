# Beyond the browser: phone line, WhatsApp and weekly reports

Many students in Classes 8 to 10 share one smartphone at home, or have only a basic
keypad phone and little data. Phase 6 brings VaaNi practice to them in three ways.

| Channel | What the student does | Needs | Status |
| --- | --- | --- | --- |
| **Missed call to learn** | Gives a missed call; VaaNi calls back. Picks a topic on the keypad, answers 5 questions by keypad or voice, hears the score | Any phone. School sets up a Twilio number | Built and tested with a mock Twilio. **Not yet tried on a real phone network** |
| **WhatsApp tutor** | Sends a voice note or a message: "practise percentages", an answer, or a question like "what is a ratio?" | WhatsApp. School sets up Twilio WhatsApp | Built and tested with a mock Twilio and a mock transcriber. **Not yet tried with real WhatsApp** |
| **Weekly report** | On the Progress page: Make report in English, हिंदी or ગુજરાતી, then Read aloud, Share, Copy or Download | Nothing extra | Working; in the e2e and axe checks |

Try the phone call without any setup at **`/phone`**: the page runs the same call logic
with an on-screen keypad, and also works offline.

## 1. Missed call to learn

### A call

```
VaaNi:   Namaste! This is VaaNi, the maths practice line. For fractions and decimals,
         press 1. Percentages, press 2. Ratio and proportion, press 3. Profit, loss and
         discount, press 4. For Hindi, press 9. To hear this again, press star.
Student: (presses 3)
VaaNi:   Ratio and proportion. You will get 5 questions. Type your answer on the keypad,
         then press hash. For a decimal point, press star. For a fraction or a ratio,
         press star twice between the two numbers. ...
         Question 1 of 5. There are 11 red beads and 8 blue beads. What is the ratio of
         red beads to blue beads?
Student: 1 1 * * 8 #
VaaNi:   You entered 11 to 8. Correct! Say the red beads first, so the ratio is 11 to 8.
         Question 2 of 5. ...
Student: 9 9 #                          (wrong)
VaaNi:   You entered 99. Not quite. Hint: What do you multiply 7 by to get 21?
         Try again: type your answer, then press hash.
...
VaaNi:   You got 4 of 5 right. Excellent work! To practise again, press 1. For another
         topic, press 2. Or just hang up. Goodbye!
```

| Key | Meaning |
| --- | --- |
| 1–4 | Choose a topic |
| 9 | Hindi instructions (questions stay in English, as in the app) |
| `*` in an answer | Decimal point: `0*75#` is 0.75 |
| `**` in an answer | Fraction or ratio: `3**4#` is 3/4 (or 3:2 for a ratio question) |
| `#` alone | Hear the question again |
| `*#` | Hint |
| Silence | "Are you still there?" up to 3 times, then goodbye |

Students can also **speak**: Twilio's speech recognition (en-IN or hi-IN) is enabled on
every prompt, and answers are graded by the same `evaluateAnswer` as the app.

### How it works

```
student's phone ──missed call──▶ Twilio ──POST /api/phone/missed-call──▶ VaaNi
                                                     ◀── <Reject reason="busy"/>  (free for the caller)
VaaNi ──(after the response) Twilio REST: create call ──▶ Twilio ──rings──▶ student
Twilio ──POST /api/phone/twilio (Digits / SpeechResult)──▶ VaaNi ──TwiML <Gather><Say>──▶ Twilio
```

- **`lib/phone/ivr.ts`**: the whole call as pure functions (`startCall`, `callTurn`).
  It uses only the keypad-friendly generator templates (numbers, fractions, ratios), so
  every question can be answered on a keypad. Same topic, seed and question number always
  gives the same question.
- **State in the URL**: each `<Gather action>` URL carries the call state (topic, seed,
  question number, score, tries), which is zod-validated on the way back in. No database,
  and nothing about the caller is stored. Tampering is pointless: a request without a
  valid Twilio signature is rejected, and the state only controls a practice quiz.
- **`lib/phone/twiml.ts`**: TwiML rendering (all text XML-escaped) and Twilio request
  signature checking (HMAC-SHA1). The test uses Twilio's own published example signature.
- **`lib/phone/handler.ts`**: the webhooks. **Off by default.** Without
  `TWILIO_AUTH_TOKEN` every route returns 404, and any request without a valid signature
  gets 403.

### Cost and abuse controls

Callbacks cost the school money, so:

- At most **3 callbacks per number per hour** and **`PHONE_DAILY_CALLBACKS` (default 200)
  per day** in total.
- Only numbers starting with **`PHONE_ALLOWED_PREFIX`** (default `+91`) are called back.
- Call turns are rate-limited per caller (120 turns, refilling 30 a minute).
- Rate limits key on a **SHA-256 hash** of the phone number. Numbers are never logged.

### Setup (Twilio)

1. Buy a Twilio number with voice. For India, check Twilio's current regulatory rules
   for Indian numbers; many schools will prefer an Indian provider (see Exotel below).
2. Set the environment (see `.env.example`):
   `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`,
   `PHONE_PUBLIC_URL=https://your-vaani.example`, and optionally
   `NEXT_PUBLIC_PHONE_NUMBER` (shown on `/phone`; set it before `npm run build`),
   `PHONE_DEFAULT_LANG=hi`, `PHONE_VOICE_EN` / `PHONE_VOICE_HI` (for example
   `Polly.Aditi`).
3. In the Twilio console, set the number's **"A call comes in"** webhook (HTTP POST) to:
   - `https://your-vaani.example/api/phone/missed-call` for missed-call-and-call-back, or
   - `https://your-vaani.example/api/phone/twilio` to answer directly (the caller pays).
4. `PHONE_PUBLIC_URL` must be exactly the origin Twilio calls, because the signature
   covers the full URL. It matters most behind a proxy or load balancer.

### Exotel

Exotel is common in India and has Indian numbers and pricing. Its call flows ("applets")
work differently from TwiML: a Passthru applet hits a URL, and a Gather applet collects
digits. Because the call logic is provider-independent (`callTurn` takes digits or speech
and returns lines to say), an Exotel adapter only needs a new renderer and handler next
to `twiml.ts`. **This adapter has not been written**, because we had no Exotel account
to test against.

## 2. WhatsApp voice-note tutor

```
Student: (voice note) "practise percentages"
VaaNi:   I heard: "practise percentages".
         Practice: percentages. 5 questions. Reply with your answer. Send hint, skip or
         stop at any time.
         Question 1 of 5: A pair of shoes costs 300 rupees and is 20 percent off. How
         many rupees do you pay?
Student: 240
VaaNi:   Correct! ...
Student: what is a ratio?
VaaNi:   A ratio says how many of one thing for every so many of another. 3 to 2 means
         for every 3 mangoes, there are 2 apples.
         (From the lesson: Ratio and Proportion.)
```

- **`lib/whatsapp/bot.ts`** (pure):
  - "1"–"4", "practise ratio" or "प्रतिशत का अभ्यास" starts 5 questions, graded by
    `evaluateAnswer`, with a hint and a second try.
  - Students can send **hint**, **skip**, **repeat** or **stop** at any time.
  - Every other message is answered only from the lesson text (`offlineAnswer`).
    "What is …" questions get the matching concept's simple explanation. The bot cannot
    make things up, and it says which lesson the answer came from.
  - If the student writes in Hindi, the instructions are in Hindi.
- **Voice notes**: replies to a voice note start with **"I heard: …"**, so a mishearing is
  obvious. If voice transcription is not configured, the bot asks the student to type.
- **Plain text, no emoji**: TalkBack reads emoji out at length ("smiling face with
  smiling eyes"), so replies contain none. A test checks this.
- **`lib/whatsapp/handler.ts`**:
  - **Off unless `WHATSAPP_ENABLED=1`** and `TWILIO_AUTH_TOKEN` are set.
  - Twilio-signed requests only.
  - Rate limit: 30 messages, refilling 10 a minute.
  - Practice sessions are kept in memory for 2 hours, keyed on a hashed number.

### Transcription is an explicit opt-in

WhatsApp voice notes have to be transcribed on the server, and that means sending the
audio to a speech-to-text service. VaaNi only does this when the school sets
`WHATSAPP_STT_API_KEY`. It works with any OpenAI-compatible
`/audio/transcriptions` endpoint (`WHATSAPP_STT_URL`, `WHATSAPP_STT_MODEL`, default
`whisper-1`).

- Audio is downloaded **only from Twilio's own host** (`*.twilio.com` over https), which
  prevents server-side request forgery. Downloads are capped at 5 MB and time out after
  5 s; transcription times out after 8 s.
- The audio and the transcript are held **in memory only** and are never stored or logged.
- Schools must tell families that voice notes are sent to the chosen speech service. A
  Bhashini ASR adapter (Indian government, free for non-commercial use) would keep the
  audio in India; see [LANGUAGES.md](LANGUAGES.md).

### Setup

Use the Twilio WhatsApp sandbox for testing, or an approved WhatsApp sender. Set
`WHATSAPP_ENABLED=1` (plus the Twilio keys above), and set the sender's **"When a message
comes in"** webhook to `https://your-vaani.example/api/whatsapp/twilio` (POST).

## 3. Weekly progress report

On **Progress → Weekly report for a parent or teacher**:

1. Choose **English**, **हिंदी** or **ગુજરાતી**, and optionally type the student's name.
2. Press **Make report**.
3. Then **Read aloud** (with a note if the device has no voice for that language),
   **Share** (the phone's share sheet, else a WhatsApp link), **Copy** or **Download**.

```
Asha की वाणी साप्ताहिक रिपोर्ट, 30 नवंबर 2026 तक का सप्ताह।
इस सप्ताह: प्रतिशत में 1 विषय का अभ्यास किया।
अब तक 15 में से 1 विषय पक्का हो गया है।
अब अच्छी पकड़: What percent means।
अभी किसी विषय में अतिरिक्त अभ्यास की ज़रूरत नहीं है।
कृपया मेहनत की तारीफ़ कीजिए, और रोज़ 10 मिनट दोहराने को कहिए।
वाणी, आवाज़ से गणित सिखाने वाले ऐप से भेजा गया।
```

- **`lib/report/weekly.ts`** (pure) builds short sentences meant to be heard: this week's
  practice, mastered so far, strong now, needs practice (at most 4 listed), warm-up
  compared with now, revision due, and one tip.
- The report is **made on the device** from local progress. Nothing is sent anywhere
  unless the student presses Share.
- "This week" means concepts whose **latest** practice was in the last 7 days. The
  progress record keeps the time of the last attempt, not every attempt, so the report
  cannot count questions answered this week.
- Topic names are translated. Concept titles stay in English, as in the app's quiz.
- The report text has a `lang` attribute (hi-IN or gu-IN), so screen readers switch voice.

## Limits (honest)

- **No real phone network or WhatsApp has been used.** Everything is tested with mocks
  that follow Twilio's documented request format and signature. The first real call will
  probably need small changes (voices, timeouts, how speech results arrive).
- **Not exactly what the plan asked for, in two places:**
  - The plan said the phone line would do "today's revision". The line offers topic
    practice instead, because a student's revision schedule lives only on their device.
  - The plan said WhatsApp would give "a spoken answer". It replies in text, which
    TalkBack reads aloud. Spoken replies need server-side TTS that sends an audio file
    (for example, the Bhashini TTS pilot recommended in [LANGUAGES.md](LANGUAGES.md)).
- No Exotel adapter (see above).
- WhatsApp sessions live in one server's memory. With several servers or serverless,
  use a shared store (for example Redis) behind the same `get`/`set` interface. A restart
  forgets an unfinished practice, which costs at most 5 questions.
- Phone and WhatsApp practice does **not** update the student's progress in the app.
  Progress lives only on the student's device (no accounts), and linking a phone number to
  a device would need consent and a design of its own.
- Phone questions are in English. Only the instructions switch to Hindi, and phone
  speech recognition of answers in Hindi depends on Twilio's hi-IN recogniser.
- The Hindi and Gujarati report and bot wording was written by us and **needs review by
  a native-speaking teacher**.
- The weekly report shares text, not an audio file. Browsers cannot record their own
  speech synthesis. The parent's phone reads the shared text aloud with TalkBack or
  "Select to Speak", or the report can be heard on the student's device.
