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
| Lesson explanations in the language (every section, simpler version and examples; questions stay in English) | ✅ all 15 lessons | ✅ all 15 lessons (Phase 10) | `content/lessons/*/hi/`, `content/lessons/*/gu/` |
| Page commands: *percentage kholo*, प्रतिशत खोलो, ટકા ખોલો, मेरी प्रगति, गणित लैब | ✅ | ✅ | `lib/voice/pageCommands.ts` |
| Answers in native script: सौ में से चालीस → 40 out of 100; तीन बटा चार → 3/4; ૧૫૦ રૂપિયા → 150 rupees; हाँ / ના for confirmations | ✅ (0–99 + सौ/हज़ार/लाख/करोड़) | ✅ (0–20, tens, common words) | `lib/i18n/indic.ts` |
| Questions asked in Hindi or Gujarati go to the tutor, not the grader | ✅ | ✅ | `INDIC_QUESTION` |
| Explanations of all 13 lessons: maths, science and AI (every section, simpler version, examples) | ✅ draft | ❌ not yet | `content/lessons/*/hi/` |
| "Hindi mein samjhao" / "English mein": switch explanation language mid-lesson | ✅ | says honestly it isn't ready | `lib/learning/explainLang.ts` |
| Offline tutor answers Hindi/Gujarati questions (via the glossary) | ✅ (answer in English) | ✅ (answer in English) | `lib/tutor/offline.ts` |
| Science and AI answer words: बल, संपर्क, दाब, तत्व, यौगिक, मिश्रण, डेटा; બળ, દબાણ, મિશ્રણ (graded as the English word) | ✅ draft | ✅ draft | `lib/i18n/glossary.ts` |
| Open a science lesson by voice: बल खोलो, दाब खोलो, मिश्रण खोलो | ✅ | ✅ (via glossary) | `lib/voice/pageCommands.ts` |
| AI tutor (if configured) answers in the student's language, English term in brackets | ✅ | ✅ | `lib/tutor/prompts.ts` |
| Home screen strings | ✅ draft | ✅ draft | `lib/i18n/strings.ts` |

Deliberate limits:

- **Questions and grading stay in English.** A translation re-tells the explanations only.
  Marking keeps working the same way every time, and a translation mistake can never
  mark a right answer wrong.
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

1. `content/lessons/math/hi/*.json`: natural school-level Hindi? Correct NCERT Hindi
   terms (भिन्न, अंश, हर, प्रतिशत, अनुपात, समानुपात, ऐकिक नियम, क्रय/विक्रय/अंकित मूल्य)?
2. `lib/i18n/commandPhrases.ts`: would a Class 8 student in Gujarat or the Hindi belt
   actually say these? Add the phrases they really use.
3. `lib/i18n/indic.ts`: number words and spellings (हज़ार/हजार, ढाई, साढ़े…).
4. `lib/i18n/glossary.ts` and the Gujarati strings in `lib/i18n/strings.ts`.

## 4.4 Better Indian voices: evaluation

VaaNi uses the browser's own speech (Web Speech API) today. It is free, works on-device on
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
