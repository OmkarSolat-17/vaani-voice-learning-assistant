# VaaNi — Voice-First AI Learning Companion

> **Learn by listening. Understand by speaking.**

VaaNi is a voice-first AI learning companion designed to help visually impaired school
students access educational content, understand concepts, and practise independently
through natural spoken interaction.

The goal is not merely to convert textbooks into audio. VaaNi aims to provide an
interactive learning experience where a student can listen, ask questions, interrupt,
practise, receive feedback, and continue learning without relying on a visual interface.

> **Note on this file:** This is the original product vision and MVP specification,
> kept for reference. The current status, setup and audit live in the
> [README](../README.md) and [AUDIT.md](AUDIT.md).

---

## 1. The Problem

Many digital learning tools depend heavily on visual navigation, text-heavy interfaces,
diagrams, and typing.

Visually impaired students may encounter barriers when:

- Navigating complex learning websites and applications.
- Accessing educational material in formats that work well with assistive technology.
- Understanding concepts from passive audio alone.
- Asking questions and practising independently.
- Keeping track of their learning progress.

VaaNi aims to make learning more accessible through conversational teaching and
structured practice.

## 2. Our Solution

VaaNi provides a voice-first learning environment where students can:

- Select a subject and topic using accessible controls or speech.
- Listen to structured, curriculum-aligned explanations.
- Ask questions naturally during lessons.
- Request simpler explanations, repetition, or examples.
- Complete quizzes using spoken answers.
- Receive feedback and explanations.
- Resume lessons and review their progress.

**Voice is the primary interface, not an optional feature.**

## 3. Target Users

- **Primary users:** Visually impaired school students.
- **Initial target:** Students in Classes 8–10 (to be validated).
- **Initial language:** English.
- **Initial platform:** Web application (responsive; may be opened on mobile browsers).
- **Potential supporting users:** Teachers and guardians.

## 4. MVP (Minimum Viable Product)

Our first version should be intentionally small and demonstrate one complete learning journey.

### Core Features

#### A. Voice interaction
- Speech input (STT).
- Spoken responses (TTS), streamed sentence-by-sentence for low latency.
- Start/stop listening controls.
- Ability to interrupt spoken output (tap/key-to-interrupt for MVP; VAD barge-in later).
- Repeat and simplify commands.

#### B. Structured lessons
- Choose a class, subject, and topic.
- Teach in short sections.
- Provide examples.
- Allow questions at any point.

#### C. Spoken quizzes
- Ask questions verbally.
- Accept spoken answers.
- Evaluate answers (LLM-assisted normalization + deterministic fallback).
- Explain mistakes constructively.

#### D. Learning progress
- Save completed lessons (client-side for MVP).
- Record quiz scores.
- Identify topics for revision.
- Resume a previous session.

#### E. Accessibility
- Keyboard navigation (no mouse-only interactions).
- Screen-reader-friendly semantic HTML.
- Clear, visible focus indicators.
- Accessible labels on all controls.
- Adjustable text size and contrast.
- No information conveyed through colour alone.
- An "assistive-tech mode" that disables app TTS and exposes a live transcript to the screen reader.
- Status announcements via `aria-live` regions.

## 5. Initial Demo Lesson

**Subject:** Mathematics
**Topic:** Understanding Percentages

The demonstration should include:

1. Introduction to percentages.
2. Explanation with everyday examples.
3. Student questions and follow-up explanations.
4. Guided practice.
5. Five-question spoken quiz.
6. Feedback and lesson summary.
7. Saved progress.

The lesson content must be **human-authored and verified** against the chosen educational
curriculum. The LLM explains and answers questions *about* this vetted content; it must not
invent factual claims.

## 6. User Journey

1. Student opens VaaNi.
2. VaaNi provides a spoken welcome.
3. Student chooses a lesson (speech or accessible controls).
4. VaaNi explains the concept (streamed audio).
5. Student interrupts or asks questions.
6. VaaNi responds contextually (streamed).
7. Student completes a spoken quiz.
8. VaaNi provides feedback and a summary.
9. Progress is saved for the next session.

## 7. Technology Stack (Decided)

| Component | Decision | Notes |
|---|---|---|
| Frontend + Backend | **Next.js (App Router) + TypeScript** | Single language, single deploy, minimal ops for a small team. No separate FastAPI for MVP. |
| Styling | Tailwind CSS | Fine as proposed. |
| Speech recognition (STT) | **Browser Web Speech API (prototype)** behind `lib/speech/stt` | $0 and gives free streaming. Validate with Indian-English testers in Phase 1; swap to Whisper / Deepgram / Azure if it fails. |
| Speech synthesis (TTS) | **Browser SpeechSynthesis (prototype)** behind `lib/speech/tts` | Swap to neural TTS (Azure / Google / ElevenLabs) later for voice quality. |
| AI tutor | LLM API, **provider-agnostic** via `lib/tutor` | Streaming tokens. OpenAI / Anthropic / Gemini interchangeable. |
| Lesson content | **Human-authored structured files** in `content/lessons/*.json` | Source of truth; LLM is constrained by it. |
| Database | **SQLite** behind a repository interface (MVP) | Single long-running-server deploy. Swap to Postgres/Supabase later if multi-user/auth arrives. |
| Progress storage | **Client-side IndexedDB (MVP)** | Privacy-friendly, no auth needed. Server-side when cross-device resume is required. |
| Version control | Git + GitHub | — |

**Hard rules carried over from the original spec:**
- Do not expose secret API keys in client-side code. All LLM/speech-provider calls go through server route handlers.
- The speech layer must remain swappable (clean interface) so a dedicated service can replace the browser implementation.

## 8. Architecture

```text
Student (keyboard / screen reader / mic)
        |
        v
Accessible Web Interface (Next.js, semantic HTML, aria-live)
        |
        v
Voice Interaction Layer  (swappable behind interfaces)
   |-- STT  ............ lib/speech/stt   (browser -> Whisper/Deepgram/Azure)
   |-- TTS  ............ lib/speech/tts   (browser -> neural TTS)
   |-- Controls ........ start/stop, tap-to-interrupt, AT-mode toggle
        |
        v
Tutoring Backend  (Next.js route handlers)
   |-- Streaming conversation loop (LLM tokens -> buffered TTS)
   |-- Lesson management (reads content/lessons/*.json)
   |-- Quiz logic (authored questions + LLM answer normalization + fallback)
   |-- Context / memory (per-session)
        |
        v
AI Tutor (LLM) + Curriculum Content (vetted, structured)
        |
        v
Progress Store
   |-- Client-side IndexedDB (MVP)
   |-- Repository interface -> server DB later
```

Key architectural principles added vs. the original:
- **Streaming voice loop:** LLM tokens are streamed and sentence-buffered into TTS; never
  generate-then-speak.
- **Swappable speech:** STT/TTS behind interfaces; browser for prototype, dedicated
  services later — no app code changes beyond the adapter.
- **Assistive-tech mode:** when on, app TTS is off and a live transcript is exposed to the
  screen reader, preventing double-speech.

## 9. Project Structure

```text
vaani/
├── app/                      # Next.js App Router
│   ├── layout.tsx            # semantic shell, aria-live regions, AT-mode provider
│   ├── page.tsx              # home / lesson picker
│   ├── learn/
│   │   └── page.tsx          # active lesson + voice loop UI
│   └── progress/
│       └── page.tsx          # review progress
├── components/
│   ├── VoiceControls/        # start/stop, interrupt, repeat, simplify
│   ├── LessonPlayer/         # renders lesson sections + transcript
│   ├── Quiz/                 # spoken quiz flow
│   └── AccessibleUI/         # focus, labels, AT-mode toggle
├── lib/
│   ├── speech/
│   │   ├── stt.ts            # STT interface + browser adapter
│   │   ├── tts.ts            # TTS interface + browser adapter
│   │   └── adapters/         # future: whisper.ts, deepgram.ts, neuralTts.ts
│   ├── tutor/
│   │   ├── client.ts         # provider-agnostic LLM client (streaming)
│   │   ├── prompts.ts        # system prompt + tutor behaviour
│   │   └── session.ts        # conversation context/memory
│   ├── quiz/
│   │   └── evaluate.ts       # answer normalization + scoring + fallback
│   ├── progress/
│   │   └── store.ts          # IndexedDB repository (interface + impl)
│   └── db/                   # future server DB repository (swappable)
├── content/
│   └── lessons/
│       └── math/
│           └── percentages.json   # vetted lesson source of truth
├── public/
├── tests/                    # unit + a11y smoke tests
├── docs/
├── README.md                 # this file (canonical)
├── .env.example
└── .github/workflows/ci.yml  # minimal CI (lint + typecheck + tests)
```

Notes:
- The separate `backend/` folder from the original proposal is **removed** — MVP is
  full-stack Next.js. If a Python service is later needed, it becomes a separate package
  behind the same `lib/*` interfaces.
- UI strings live in a single `lib/i18n` module even though only English ships now, so
  future multi-language work is mechanical.

## 10. Development Roadmap (refined)

### Phase 0 — Decisions & scaffold
- Lock stack (this doc), repo structure, `.env.example`, ESLint/TS, minimal CI.
- Define the `lib/speech` and `lib/tutor` interfaces.

### Phase 1 — Voice plumbing + validation spike
- Mic permission handling; STT/TTS adapters behind interfaces.
- Minimal accessible shell: semantic HTML, focus management, `aria-live` status.
- **Validation spike:** test browser STT with Indian-English speakers. Decide swap now if needed.

### Phase 2 — Streaming conversation loop
- Streaming LLM → sentence-buffered TTS.
- Conversation context; repeat / simplify commands.
- Tap/key-to-interrupt (push-to-talk fallback).

### Phase 3 — Lesson + content model
- Author the Percentages lesson as structured JSON (vetted).
- Explainer system prompt constrained by content; Q&A; guided practice.

### Phase 4 — Spoken quizzes
- Authored questions + acceptance criteria.
- Spoken-answer normalization + scoring with deterministic fallback; constructive feedback.

### Phase 5 — Progress
- Client-side IndexedDB save/resume/review.
- Accessible announcement of progress.

### Phase 6 — Accessibility & AT testing
- Keyboard-only; NVDA, VoiceOver, TalkBack.
- Assistive-tech mode (disable app TTS, live transcript).
- Usability feedback from visually impaired users, with consent and supervision.

### Phase 7 — Hardening
- VAD-based barge-in.
- Neural-TTS swap.
- Privacy/compliance review (synthetic data for prototype; guardian-consent flow for pilot).

## 11. Out of Scope for the First Prototype

- Every grade and subject.
- Multiple languages (structure strings now, implement later).
- A native Android/iOS app.
- Advanced teacher dashboards.
- Image or diagram understanding.
- A complex recommendation engine.
- Our own speech or AI models.

## 12. Accessibility Principles (expanded)

Accessibility is a core requirement, not a final polish step.

- Use semantic HTML; label all controls.
- Maintain logical keyboard focus and visible focus indicators.
- Support full keyboard operation (no mouse-only paths).
- Use `aria-live` regions for status and for the live transcript.
- Respect `prefers-reduced-motion`.
- Provide text alternatives for audio interactions (transcript).
- Avoid unnecessary visual complexity; do not rely on colour alone.
- Provide a clear way to stop listening or speaking.
- Provide an **assistive-tech mode** so the app's own TTS does not fight the screen reader.
- Test with actual assistive technologies (NVDA, VoiceOver, TalkBack), including mobile web.

## 13. Privacy, Safety & Compliance

Because the intended users are school students (minors):

- Request microphone access only when needed.
- Do not record continuously; avoid retaining raw audio by default.
- Collect minimal personal information.
- Protect learning-progress data.
- Use age-appropriate educational responses.
- **Compliance:** India's DPDP Act 2023 places obligations on processing children's data
  (guardian consent, etc.). The prototype must use **synthetic / demo data only** — no real
  student PII. A real pilot requires a guardian-consent flow and a data-protection review.
- Establish appropriate consent and child-data safeguards before any real student pilot.

## 14. Key Engineering Decisions & Trade-offs

These were open questions in the original spec; resolved here to avoid rework:

1. **Full-stack Next.js, no separate FastAPI (MVP).** Two stacks = two deploys, two
   dependency trees, coordination overhead for a small team. Revisit Python only for local
   Whisper or heavy ML.
2. **Browser STT/TTS for prototype, swappable.** $0 and free streaming, but validate
   Indian-English quality early; pre-plan the Whisper/Deepgram/Azure/neural-TTS swap.
3. **Single long-running server + SQLite (MVP).** Avoids the Vercel-ephemeral-FS trap.
   If serverless is required, use managed Postgres from day one. Data behind a repository
   interface so the DB is swappable.
4. **Client-side progress (MVP).** Privacy-friendly, no auth. Server-side + auth only when
   cross-device resume is needed.
5. **Streaming voice loop.** Latency-critical; generate-then-speak is not acceptable.
6. **Vetted content is source of truth.** LLM explains/answers about it; factual claims must
   not be hallucinated.

## 15. Definition of Done for the First Prototype

The MVP demonstration is ready when a user can:

- Open the application.
- Navigate without a mouse.
- Start a lesson.
- Hear a clear, streamed explanation.
- Ask a spoken question.
- Interrupt the tutor.
- Receive a relevant response.
- Complete a spoken quiz.
- Hear feedback.
- Save and resume progress.

## 16. Team Collaboration

**Person A — Frontend & Accessibility**
- UI and page structure.
- Keyboard and screen-reader support (incl. AT-mode).
- Voice interaction controls.

**Person B — AI & Learning Logic**
- Tutor prompts and curriculum context.
- Lesson flow and content authoring.
- Quiz generation and evaluation.

**Shared**
- Integration, testing, product decisions, user feedback, documentation.

Agree on the module interfaces (Section 9) before both people build overlapping features.

## 17. Guiding Principle

> Build a learning experience that a visually impaired student can genuinely use
> independently. A working, accessible, reliable lesson is more valuable than a large
> collection of unfinished features.

---

## Status

**Project stage:** Concept / early prototype planning
**MVP focus:** One accessible, voice-interactive Mathematics lesson
**Next step:** Phase 0 — lock decisions (this doc) and scaffold the project.
