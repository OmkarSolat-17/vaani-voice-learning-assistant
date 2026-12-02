"use client";

import { useEffect, useRef, useState } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { getTtsEngine } from "@/lib/speech/tts";
import { useSettings } from "@/lib/settings/useSettings";
import { playTune } from "@/lib/audio/earcons";
import { downloadText } from "@/lib/teacher/download";
import { setCertificateName, useRewards } from "@/lib/motivation/store";
import {
  BADGES,
  certLangOf,
  certificateText,
  certificates,
  challengeStatus,
  challengeText,
  localDay,
  streakOf,
  streakText,
  summaryText,
  type CertLang,
  type LessonDone,
} from "@/lib/motivation/rewards";
import { certificateHtml } from "@/lib/motivation/certificate";

const CERT_LANGS: { code: CertLang; label: string; bcp47: string }[] = [
  { code: "en", label: "English", bcp47: "en-IN" },
  { code: "hi", label: "हिन्दी (Hindi)", bcp47: "hi-IN" },
  { code: "gu", label: "ગુજરાતી (Gujarati)", bcp47: "gu-IN" },
];

// Streak, weekly challenge, badges (each with its own sound) and lesson
// certificates. Everything is in words first; sounds are an extra.
// Rendered only in the browser after progress loads.
export function RewardsPanel() {
  const log = useRewards();
  const announce = useAnnouncer();
  const [settings] = useSettings();
  const today = localDay();
  const streak = streakOf(log, today);
  const challenge = challengeStatus(log, today);
  const earned = new Map(log.badges.map((b) => [b.id, b.day]));
  const certs = certificates(log);
  const [lang, setLang] = useState<CertLang>(() => certLangOf(settings.lang));
  const [name, setName] = useState(log.name);
  const tts = useRef<ReturnType<typeof getTtsEngine> | null>(null);

  useEffect(() => () => tts.current?.cancel(), []);

  const speak = (text: string, bcp47 = "en-IN") => {
    tts.current ??= getTtsEngine();
    tts.current.cancel();
    if (settings.screenReaderMode || !settings.autoSpeak || !tts.current.isSupported()) return announce(text);
    tts.current.speak(text, { lang: bcp47, rate: settings.rate }, {});
  };

  const bcp = CERT_LANGS.find((l) => l.code === lang)!.bcp47;
  const hearCert = (c: LessonDone) => {
    const t = certificateText(c, name, lang);
    speak(`${t.title}. ${t.body}`, bcp);
  };
  const downloadCert = (c: LessonDone) => {
    downloadText(`vaani-certificate-${c.id}.html`, certificateHtml(c, name, lang), "text/html");
    announce(`Certificate for ${c.topic} saved to your downloads.`);
  };

  return (
    <section aria-labelledby="rewards-heading" className="card flex flex-col gap-4" data-testid="rewards">
      <h2 id="rewards-heading" className="text-xl font-semibold">
        Streaks and badges
      </h2>
      <p>
        <button type="button" className="btn" onClick={() => speak(summaryText(log, today))}>
          Read my rewards aloud
        </button>
      </p>

      <div>
        <h3 className="font-semibold">Daily streak</h3>
        <p data-testid="streak">
          <span aria-hidden="true">🔥 </span>
          {streakText(streak)}
        </p>
      </div>

      <div>
        <h3 className="font-semibold">Weekly challenge</h3>
        <p data-testid="challenge">{challengeText(challenge)}</p>
        <p className="text-muted">A new challenge starts every Monday.</p>
      </div>

      <div>
        <h3 className="font-semibold">
          Badges: {earned.size} of {BADGES.length}
        </h3>
        <p className="text-muted">Every badge has its own short tune. Play them to learn them by ear.</p>
        <ul className="mt-2 flex flex-col gap-2" data-testid="badges">
          {BADGES.map((b) => {
            const day = earned.get(b.id);
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-2">
                <span aria-hidden="true">{day ? "🏅" : "○"}</span>
                <span>
                  <strong>{b.name}</strong>: {day ? `earned. ${b.how}` : `not yet. ${b.how}`}
                </span>
                <button type="button" className="btn" aria-label={`Play sound: ${b.name}`} onClick={() => playTune(b.tune)}>
                  Play sound
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">Certificates</h3>
        {certs.length === 0 ? (
          <p>Finish a lesson to get your first certificate.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span>Name on the certificate (optional, stays on this device)</span>
                <input
                  className="field"
                  value={name}
                  maxLength={60}
                  autoComplete="off"
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => setCertificateName(name.trim())}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Language</span>
                <select className="field" value={lang} onChange={(e) => setLang(e.target.value as CertLang)}>
                  {CERT_LANGS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <ul className="flex flex-col gap-2" data-testid="certificates">
              {certs.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2">
                  <span>
                    <strong>{c.topic}</strong>: {c.correct} of {c.total} in the quiz.
                  </span>
                  <button type="button" className="btn" aria-label={`Hear the certificate for ${c.topic}`} onClick={() => hearCert(c)}>
                    Hear
                  </button>
                  <button type="button" className="btn" aria-label={`Download the certificate for ${c.topic}`} onClick={() => downloadCert(c)}>
                    Download
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-muted">
              Certificates are for encouragement. They are not an official qualification, and the lessons are still waiting for a
              teacher&apos;s review.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
