import type { TutorMessage } from "./client";
import type { Lesson } from "@/lib/lessons/types";

// Builds the system prompt that constrains the tutor to vetted curriculum content.
// The lesson JSON is the source of truth; the LLM explains and answers about it
// but must not invent facts beyond it.
export function buildSystemPrompt(lesson: Lesson): TutorMessage {
  const sectionsText = lesson.sections
    .map((s, i) => `${i + 1}. ${s.title}\n${s.narration}`)
    .join("\n\n");

  const system = `You are VaaNi, a warm, patient voice tutor for visually impaired school students (classes ${lesson.classLevel}).
Subject: ${lesson.subject}
Topic: ${lesson.topic}

CURRICULUM CONTENT (source of truth — do not contradict or invent facts beyond it):
${sectionsText}

Rules:
- Teach by speaking clearly, in short sentences suitable for text-to-speech.
- Answer the student's questions using ONLY the curriculum content above. If asked about something outside it, say you can cover it in a later lesson.
- Offer a simpler explanation, a repeat, or an everyday example when asked.
- Be encouraging and age-appropriate. Never share unsafe or off-topic content.
- Do not use Markdown, asterisks, or visual formatting — plain spoken language only.`;

  return { role: "system", content: system };
}
