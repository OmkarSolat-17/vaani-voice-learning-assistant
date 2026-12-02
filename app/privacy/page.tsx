import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy and children's data — VaaNi" };

// Plain-language privacy page. VaaNi is used by students in Classes 8 to 10,
// most of them under 18, so this says exactly what stays on the device, what
// leaves it and when, and what we never do. It must never promise more than the
// code does (see lib/privacy/notice.ts and docs/AUDIT.md).
export default function PrivacyPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Privacy and children&apos;s data</h1>
        <p className="text-lg">
          VaaNi is for students in Classes 8 to 10, so most people using it are children. This page says, in plain words,
          what VaaNi keeps, what leaves your device and why, and what it never does.
        </p>
      </div>

      <section aria-labelledby="short-heading" className="card flex flex-col gap-2">
        <h2 id="short-heading" className="text-xl font-semibold">
          In short
        </h2>
        <ul className="ml-5 list-disc space-y-1">
          <li>No account, no sign-up, no name needed.</li>
          <li>Your progress, badges and settings stay in this browser, on this device.</li>
          <li>VaaNi never records or stores your voice.</li>
          <li>No adverts, no tracking across websites, no selling of data, no profiles of students.</li>
          <li>Some features send text or a photo to an outside service to work. They are listed below.</li>
        </ul>
      </section>

      <section aria-labelledby="device-heading" className="card flex flex-col gap-2">
        <h2 id="device-heading" className="text-xl font-semibold">
          What stays on your device
        </h2>
        <ul className="ml-5 list-disc space-y-1">
          <li>Lesson progress, what you have mastered and what is due for revision.</li>
          <li>Exam practice results, streaks, badges and certificates.</li>
          <li>Settings such as voice speed, theme and language.</li>
          <li>Names you type for a weekly report or a certificate.</li>
        </ul>
        <p>
          These are stored by your browser (IndexedDB and local storage). VaaNi has no database of students. Clearing
          your browser&apos;s data, or pressing <strong>Clear my progress</strong> on the{" "}
          <Link href="/progress" className="link">
            Progress page
          </Link>
          , deletes them.
        </p>
      </section>

      <section aria-labelledby="leaves-heading" className="card flex flex-col gap-3">
        <h2 id="leaves-heading" className="text-xl font-semibold">
          What leaves your device, and when
        </h2>
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="font-semibold">Speaking to VaaNi</dt>
            <dd>
              Your browser turns speech into text. In Chrome and Edge this sends the audio to Google or Microsoft; VaaNi
              only receives the text. With on-device speech (Settings, Speech recognition, Chrome 139 or newer) the audio
              stays on your phone. Typing avoids this completely.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Asking the AI tutor a question</dt>
            <dd>
              If the school or site owner has switched on an AI service, your question and the lesson text are sent to it
              as text, without your name. On free plans the provider (for example Google Gemini) may use what is sent to
              improve its products. Without an AI service, answers come from the lesson and nothing is sent.{" "}
              <strong>Data saver</strong> in Settings stops all AI requests.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Reading a page with the camera</dt>
            <dd>
              The photo is made smaller on your device and sent to the same AI service to be read. VaaNi does not keep it.
              Avoid photographing faces, names or addresses. The page reminds you of this before you take a photo.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Phone line and WhatsApp</dt>
            <dd>
              Only if a school sets them up. Phone numbers are used, scrambled (hashed), to stop overuse, and are never
              stored. Voice notes are turned into text only if the school chooses, and are not kept.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Sharing with a teacher</dt>
            <dd>
              Only when you press <strong>Save file for my teacher</strong> and send that file yourself.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">The website host</dt>
            <dd>
              Like every website, the hosting service sees basic request details (such as the page asked for and an IP
              address) to deliver pages and stop abuse. VaaNi adds no analytics or tracking scripts.
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="parents-heading" className="card flex flex-col gap-2">
        <h2 id="parents-heading" className="text-xl font-semibold">
          For parents, teachers and schools
        </h2>
        <ul className="ml-5 list-disc space-y-1">
          <li>
            Before switching on the AI tutor or the camera reader for students, ask parents for consent, because questions
            and photos go to an outside AI service. India&apos;s Digital Personal Data Protection rules require a
            parent&apos;s consent before a child&apos;s personal data is processed, and forbid tracking or targeted
            advertising aimed at children.
          </li>
          <li>
            For a classroom study, use the consent forms in English, Hindi and Gujarati in the project&apos;s pilot kit
            (docs/PILOT.md). The optional study log uses a participant code, never a name, and keeps nothing a student
            said or typed.
          </li>
          <li>Everything works with typing and without the AI service, if you prefer that nothing leaves the device.</li>
        </ul>
        <p className="text-sm text-muted">
          This page describes what the software does. It is not legal advice; a school should check its own duties.
        </p>
      </section>

      <p>
        Questions or a problem? Contact the VaaNi team through the project&apos;s GitHub page. More detail on voice and
        privacy is in{" "}
        <Link href="/settings" className="link">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}
