# Indian languages in VaaNi

Status: **experimental**. Everything below works and is tested, but each word list and
every translated sentence still needs to be **reviewed by a native speaker** (and the
lessons by a mathematics teacher) before VaaNi is used in classrooms. Nothing here has
been tested with students yet.

## What works today

| Feature | Hindi | Gujarati | Where |
| --- | --- | --- | --- |
| Indian number system in answers and in the Maths Lab: "two lakh fifty thousand", "1,50,000", "1.5 crore" | ✅ (English words too) | ✅ | `lib/quiz/numbers.ts` |
| Numbers spoken the Indian way: 150000 → "1 lakh 50 thousand"; "read 1,50,000"; "5 million in lakh" | ✅ | ✅ | `lib/lab/calculator.ts` |
| Lesson commands, in Hinglish and native script: *aage*, *phir se bolo*, *samajh nahi aaya*, *udaharan do*, *sanket do*, *main kahan hoon*; *aagal*, *pharithi*, *samjayu nahi* | ✅ | ✅ | `lib/i18n/commandPhrases.ts` |
| Lesson explanations in the language (every section, simpler version and examples) | ✅ all 20 lessons | ✅ all 20 lessons | `content/lessons/*/hi/`, `content/lessons/*/gu/` |
| **A whole lesson in the language**: worked examples, recap and common mistakes, every question, hints, explanations and feedback ("सही!", "બરાબર નથી.", "ફરી પ્રયત્ન કરો:"); answers in the language or in English | ✅ linear equations in two variables | ✅ 3 lessons: linear equations in two variables (Class 9), linear equations and percentages (Class 8) | `lib/learning/localLesson.ts`; the lesson page offers it when the translation covers everything |
| **Talk freely** in the language: "खुलकर बात करें", "baat karein", "વાત કરીએ" to start, "पाठ पर वापस", "પાઠ પર પાછા" to return to the exact step | ✅ (AI replies in Hindi) | ✅ (AI replies in Gujarati) | `lib/learning/talk.ts`; offline, the answer is the English lesson text and only the follow-up question is in the language |
| Natural recorded voice for the home sample, Asha's demo and the whole demo lesson | ✅ when recorded | ✅ when recorded | [VOICE.md](VOICE.md); nothing is recorded until `npm run voice:record` is run |
| Page commands: *percentage kholo*, प्रतिशत खोलो, ટકા ખોલો, मेरी प्रगति, गणित लैब | ✅ | ✅ | `lib/voice/pageCommands.ts` |
| Answers in native script: सौ में से चालीस → 40 out of 100; तीन बटा चार → 3/4; પોણું, 3 બટા 4, ત્રણ ચતુર્થાંશ → 3/4; પા, एक चौथाई → 1/4; સોમાંથી ચાલીસ → 40 out of 100; ઓછા ત્રણ → −3; ૧૫૦ રૂપિયા → 150 rupees; हाँ / ના for confirmations | ✅ (0–99 + सौ/हज़ार/लाख/करोड़) | ✅ (0–20, tens, common words) | `lib/i18n/indic.ts` |
| Questions asked in Hindi or Gujarati go to the tutor, not the grader | ✅ | ✅ | `INDIC_QUESTION` |
| "Hindi mein samjhao" / "Gujarati ma samjavo" / "English mein": switch the explanation language mid-lesson | ✅ | ✅ | `lib/learning/explainLang.ts` |
| Offline tutor answers Hindi/Gujarati questions (via the glossary) | ✅ (answer in English) | ✅ (answer in English) | `lib/tutor/offline.ts` |
| Science and AI answer words: बल, संपर्क, दाब, तत्व, यौगिक, मिश्रण, डेटा; બળ, દબાણ, મિશ્રણ (graded as the English word) | ✅ draft | ✅ draft | `lib/i18n/glossary.ts` |
| Open a science lesson by voice: बल खोलो, दाब खोलो, मिश्रण खोलो | ✅ | ✅ (via glossary) | `lib/voice/pageCommands.ts` |
| AI tutor (if configured) answers in the student's language, English term in brackets | ✅ | ✅ | `lib/tutor/prompts.ts` |
| Home screen strings | ✅ draft | ✅ draft | `lib/i18n/strings.ts` |

Deliberate limits:

- **Grading always uses the English answer key.** In most lessons a translation re-tells
  the explanations and the questions stay in English. In a whole translated lesson the
  question, hints and feedback are in the language, but the answer is still checked
  against the English key (Hindi and Gujarati number words and maths words are turned
  into English first). Marking works the same way every time, and a translation mistake
  can never mark a right answer wrong.
- **Three lessons are translated whole in Gujarati so far**: linear equations in two
  variables (the demo lesson, also whole in Hindi), and Class 8 linear equations and
  percentages, the lessons a Gujarati-medium teacher is asked to review first. Translating a whole lesson means its questions,
  hints, misconception replies, worked examples and recap, which is about three times
  the text of the explanations.
- **Romanised Hindi number words are not converted** (*do* = 2 is also the English
  "do"; *teen*, *char* are ambiguous). Chrome's Hindi recogniser returns Devanagari or
  digits, which are handled. Students using English recognition can say the numbers in
  English.
- **Gujarati number words** cover 0–20, the tens and common words only; larger numbers
  usually arrive as digits from the recogniser.

## Safety nets (tested)

- Every translation is validated when lessons load. **The build fails** if a section or
  concept is missing, the number of examples differs, or **any number in the English text
  is missing from the translation**. A mistranslated "25 percent" cannot ship.
  (`lib/lessons/translations.ts`, `tests/unit/translations.test.ts`)
- English maths terms stay next to the Indian ones, so students learn both and can
  follow English exams: "प्रतिशत (percent)", "हर (denominator)", "क्रय मूल्य (cost price)".
- Text in Devanagari is spoken with a Hindi voice and Gujarati text with a Gujarati
  voice. The voice is chosen explicitly, preferring voices on the device. If a device
  has no Hindi voice, VaaNi says so and explains how to add one.
- Translated text carries a `lang` attribute (WCAG 3.1.2), so NVDA, JAWS, TalkBack and
  VoiceOver switch to the right voice in screen-reader mode.

## Native-speaker review checklist

Please review, then change `status` to `"reviewed"` and `verified` to `true` in the file:

1. `content/lessons/math/{hi,gu}/linear-two-variables.json` first: it is the whole lesson
   a Hindi- or Gujarati-medium student will do from start to end, and the one in the
   demo. Then `content/lessons/math/gu/{linear-equations,percentages}.json`, also whole
   lessons (ત્રાજવું, ક્રમિક સંખ્યાઓ, વળતર, પા and પોણું: natural for Class 8?). Are the questions and feedback natural for Class 9? Correct terms (रैखिक
   समीकरण, ढलान, अक्ष; સુરેખ સમીકરણ, ઢાળ, અક્ષ)?
2. `content/lessons/math/hi/*.json`: natural school-level Hindi? Correct NCERT Hindi
   terms (भिन्न, अंश, हर, प्रतिशत, अनुपात, समानुपात, ऐकिक नियम, क्रय/विक्रय/अंकित मूल्य)?
3. `lib/i18n/commandPhrases.ts` and `lib/learning/talk.ts`: would a Class 8 student in Gujarat or the Hindi belt
   actually say these? Add the phrases they really use.
4. `lib/i18n/indic.ts`: number words and spellings (हज़ार/हजार, ढाई, साढ़े…).
5. `lib/i18n/glossary.ts` and the Gujarati strings in `lib/i18n/strings.ts`.

## 4.4 Better Indian voices: evaluation

VaaNi uses the browser's own speech (Web Speech API) for everything that is not recorded.
Since Phase 12, the most-heard lines can be recorded once with Gemini text-to-speech and
shipped as small MP3 files ([VOICE.md](VOICE.md)). That gives natural Hindi and Gujarati for
the demo and the demo lesson at no running cost, with the browser voice as the fallback. It is free, works on-device on
many phones, needs no keys and stores no audio. Quality and Hindi/Gujarati availability
vary by device. Gujarati voices are often missing on Windows and older Android phones.

The facts below come from the model cards and public documentation. **I have not
benchmarked them for VaaNi yet.**

| Option | What | Languages | Licence / access | Fit for VaaNi |
| --- | --- | --- | --- | --- |
| **Browser speech** (current) | TTS + STT built into Chrome / Edge / Safari / Android | Depends on the device | Free, nothing to host | ✅ Keep as the **default and the fallback** |
| **AI4Bharat Indic Parler-TTS** | Open TTS; voice chosen by a text description; named voices e.g. Hindi *Rohit/Divya*, Gujarati *Yash/Neha* | 20 Indian languages + English ([model card](https://huggingface.co/ai4bharat/indic-parler-tts-pretrained/blob/dec3aa85cc357c227fcb118dfdebaae770adbf61/README.md)) | Apache-2.0 | Good candidate to self-host for consistent Hindi/Gujarati voices. Needs a GPU server; too slow for phones |
| **AI4Bharat IndicF5** | Open TTS that copies a reference voice | 11 Indian languages incl. Hindi, Gujarati; **no English** ([overview](https://www.aimodels.fyi/models/huggingFace/indicf5-ai4bharat)) | MIT; cloning a voice needs explicit permission | Possible later with a consented teacher's voice. Mixed Hindi-English text is a problem |
| **AI4Bharat IndicConformer 600M** | Open speech recognition (CTC + RNNT) | All 22 scheduled languages ([model card](https://huggingface.co/ai4bharat/indic-conformer-600m-multilingual)) | MIT; contact details needed to download. The card now recommends the newer *Indic-Transcribe* (25 languages) | Strong option for server-side recognition of Hindi/Gujarati answers. Community 8-bit ONNX builds exist ([example](https://huggingface.co/divyanshu2404/indic-conformer-600m-int8)), so on-device use is worth testing |
| **Bhashini** (Government of India, MeitY) | Hosted ASR, TTS, translation, transliteration; models from AI4Bharat, IIT, CDAC and others via the ULCA platform ([ULCA](https://github.com/bhashini-dibd/ulca)) | 22 scheduled languages | Free registration for an API key. Reported free for non-commercial use ([overview](https://caller.digital/blog/open-source-voice-ai-india-sarvam-ai4bharat-bhasini-2026)) | Best first step: no GPU to run, government-backed (good for schools). Third-party kits report 8 kHz WAV TTS output ([example](https://github.com/karana100010/bhashini-kit)), so check whether quality is good enough for long listening |

### Recommendation

1. **Keep browser speech as the default and fallback** (works offline, private, free).
2. **Pilot Bhashini TTS for Hindi and Gujarati** behind the existing `TtsEngine`
   interface (`lib/speech/types.ts`). Add a server route `/api/speech/tts` with the key
   kept on the server, a timeout, a per-student rate limit and **no audio stored**, the
   same rules as `/api/tutor`. Use it only when the device has no voice for the language
   (`hasVoiceFor()` already detects this), or when the student turns it on.
3. **Measure before switching**: with 5 to 10 students, compare browser vs Bhashini vs
   Indic Parler-TTS on (a) understanding of a lesson section, (b) preference,
   (c) speed on a 2G/3G connection. Track the misheard-answer rate for IndicConformer vs
   browser recognition with the confirmation logs (target from the plan: under 2 %).
4. Self-host Indic Parler-TTS / IndicConformer only if the pilot shows that Bhashini's
   quality or latency is not good enough. It needs a GPU server, which is a real cost
   for a school project.

Whatever is chosen, the rules stay: no audio stored, keys only on the server, and
everything must still work with no speech provider (typing + screen reader).
