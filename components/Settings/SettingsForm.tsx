"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import { useSettings } from "@/lib/settings/useSettings";
import {
  DEFAULT_SETTINGS,
  RATE_MAX,
  RATE_MIN,
  SUPPORTED_LANGS,
  VOLUME_MAX,
  VOLUME_MIN,
  type Settings,
} from "@/lib/settings/settings";
import { BrowserTtsEngine } from "@/lib/speech/adapters/browserTts";
import { EARCON_GUIDE, playEarcon } from "@/lib/audio/earcons";
import { RecordedVoiceStatus } from "./RecordedVoiceStatus";
import { VOICE_PRIVACY_DETAILS } from "@/lib/privacy/notice";
import { OfflineSettings, SpeechRecognitionSettings } from "./OfflineSettings";

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  const announce = useAnnouncer();
  // The switch sits inside its label, so a screen reader meets one item, not a
  // switch followed by the same words again.
  return (
    <div className="flex flex-col gap-1">
      <label className="flex cursor-pointer items-start gap-3 font-semibold">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => {
            onChange(e.target.checked);
            announce(`${label}: ${e.target.checked ? "on" : "off"}.`);
          }}
          aria-describedby={`${id}-d`}
          className="mt-1 h-6 w-6 shrink-0 accent-[var(--accent)]"
        />
        <span>
          {label} <span aria-hidden="true" className="text-sm font-normal text-muted">({checked ? "on" : "off"})</span>
        </span>
      </label>
      <p id={`${id}-d`} className="ml-9 text-sm text-muted">
        {description}
      </p>
    </div>
  );
}

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`btn has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
              value === o.value ? "btn-primary" : ""
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {value === o.value ? <span aria-hidden="true">✓ </span> : null}
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsForm() {
  const [s, update] = useSettings();
  const announce = useAnnouncer();

  const router = useRouter();
  const set = (patch: Partial<Settings>, message?: string) => {
    update(patch);
    if (message) announce(message);
  };

  const preview = () => {
    const tts = new BrowserTtsEngine();
    if (!tts.isSupported()) {
      announce("Speech synthesis is not available in this browser.");
      return;
    }
    tts.speak("This is how VaaNi sounds. Twenty five percent means twenty five out of a hundred.", {
      lang: s.lang,
      rate: s.rate,
      volume: s.volume,
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Settings</h1>
      <p className="text-muted">Changes are saved automatically on this device.</p>
      <p className="card" data-testid="settings-now">
        <strong>Right now:</strong> speech in {SUPPORTED_LANGS.find((l) => l.code === s.lang)?.label ?? s.lang} ·{" "}
        {s.theme === "dark" ? "night" : s.theme === "contrast" ? "high contrast" : "light"} theme ·{" "}
        {s.textSize === "xlarge" ? "extra large" : s.textSize} text · screen-reader mode {s.screenReaderMode ? "on" : "off"} ·
        keyboard shortcuts {!s.shortcuts ? "off" : s.shortcutKeys === "single" ? "single letters" : "Alt + Shift + letter"}.
      </p>

      <section aria-labelledby="voice-heading" className="card flex flex-col gap-4">
        <h2 id="voice-heading" className="text-xl font-semibold">
          Voice
        </h2>
        <Toggle
          label="Screen-reader mode"
          description="VaaNi's own voice is turned off and everything is sent to your screen reader (NVDA, JAWS, VoiceOver, TalkBack), so two voices never talk over each other."
          checked={s.screenReaderMode}
          onChange={(v) => set({ screenReaderMode: v }, v ? "Screen-reader mode on." : "Screen-reader mode off.")}
        />
        <Toggle
          label="Speak automatically"
          description="Read lessons and answers aloud with VaaNi's voice. Turn off to read the text yourself."
          checked={s.autoSpeak}
          onChange={(v) => set({ autoSpeak: v })}
        />
        <Toggle
          label="Natural recorded voice"
          description="Where a line was recorded in advance with a natural voice, play the recording. Your device's voice reads everything else, and takes over if a recording cannot play."
          checked={s.recordedVoice}
          onChange={(v) => set({ recordedVoice: v })}
        />
        <RecordedVoiceStatus />
        <div className="flex flex-col gap-2">
          <label htmlFor="rate" className="font-semibold">
            Speaking speed: {s.rate.toFixed(1)}×
          </label>
          <input
            id="rate"
            type="range"
            min={RATE_MIN}
            max={RATE_MAX}
            step={0.1}
            value={s.rate}
            onChange={(e) => set({ rate: Number(e.target.value) })}
            aria-valuetext={`${s.rate.toFixed(1)} times`}
            className="w-full max-w-md accent-[var(--accent)]"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="volume" className="font-semibold">
            Volume: {Math.round(s.volume * 100)}%
          </label>
          <input
            id="volume"
            type="range"
            min={VOLUME_MIN}
            max={VOLUME_MAX}
            step={0.1}
            value={s.volume}
            onChange={(e) => set({ volume: Number(e.target.value) })}
            aria-valuetext={`${Math.round(s.volume * 100)} percent`}
            className="w-full max-w-md accent-[var(--accent)]"
          />
          <p className="text-sm text-muted">In a lesson you can also say &ldquo;louder&rdquo; or &ldquo;quieter&rdquo;.</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="lang" className="font-semibold">
            Speech language
          </label>
          <select id="lang" className="field max-w-md" value={s.lang} onChange={(e) =>
              set({ lang: e.target.value }, `Speech language: ${SUPPORTED_LANGS.find((l) => l.code === e.target.value)?.label ?? e.target.value}.`)
            }>
            {SUPPORTED_LANGS.map((l) => (
              <option key={l.code} value={l.code} lang={l.code}>
                {l.label}
                {l.experimental ? " (experimental)" : ""}
              </option>
            ))}
          </select>
          <p className="text-sm text-muted">
            Lessons are in English. With Hindi or Gujarati you can also say commands and answers in that language, like
            &ldquo;aage&rdquo;, &ldquo;phir se bolo&rdquo;, &ldquo;samajh nahi aaya&rdquo; or &ldquo;pharithi&rdquo;.
          </p>
        </div>
        <p>
          <button type="button" className="btn" onClick={preview}>
            Hear a sample
          </button>
        </p>
      </section>

      <section aria-labelledby="feedback-heading" className="card flex flex-col gap-4">
        <h2 id="feedback-heading" className="text-xl font-semibold">
          Sounds and controls
        </h2>
        <Toggle
          label="Streaks and badges"
          description="After answers and lessons, VaaNi tells you about new badges, your daily streak and the weekly challenge. Turn off if it distracts you; your badges are kept."
          checked={s.rewards}
          onChange={(v) => set({ rewards: v })}
        />
        <Toggle
          label="Sound cues"
          description="Short tones when VaaNi starts listening, when it is your turn, and for correct and try-again answers."
          checked={s.earcons}
          onChange={(v) => {
            set({ earcons: v });
            if (v) playEarcon("correct");
          }}
        />
        {s.earcons ? (
          <details className="flex flex-col gap-2">
            <summary className="cursor-pointer font-semibold">Learn the sounds</summary>
            <ul className="mt-2 flex flex-col gap-2">
              {EARCON_GUIDE.map((e) => (
                <li key={e.name}>
                  <button type="button" className="btn text-left" onClick={() => playEarcon(e.name)}>
                    <span aria-hidden="true">▶ </span>Play: {e.meaning}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <Toggle
          label="Vibration"
          description="Vibrate on answers, on phones that support it."
          checked={s.haptics}
          onChange={(v) => set({ haptics: v })}
        />
        <Toggle
          label="Keyboard shortcuts"
          description="Talk, next, repeat, go back and more from the keyboard. Turn off if they clash with your assistive technology."
          checked={s.shortcuts}
          onChange={(v) => set({ shortcuts: v })}
        />
        {s.shortcuts ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="font-semibold">Shortcut keys</legend>
            <label className="flex items-start gap-2">
              <input
                type="radio"
                name="shortcutKeys"
                value="alt-shift"
                checked={s.shortcutKeys === "alt-shift"}
                onChange={() => set({ shortcutKeys: "alt-shift" }, "Alt Shift shortcuts.")}
                className="mt-1"
              />
              <span>
                Alt + Shift + letter (recommended with a screen reader). Alt+Shift+M to talk, Alt+Shift+N for next. Works
                in NVDA and JAWS browse mode and while typing.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="radio"
                name="shortcutKeys"
                value="single"
                checked={s.shortcutKeys === "single"}
                onChange={() => set({ shortcutKeys: "single" }, "Single-key shortcuts.")}
                className="mt-1"
              />
              <span>Single letters. M to talk, N for next. Fastest without a screen reader.</span>
            </label>
          </fieldset>
        ) : null}
        <Toggle
          label="Say where I am when a page opens"
          description="When you move to another page, VaaNi says which page it is and what you can do next. Not used in screen-reader mode, where your screen reader reads the page heading."
          checked={s.announcePages}
          onChange={(v) => set({ announcePages: v })}
        />
        <Toggle
          label="Hands-free listening (experimental)"
          description="Start listening automatically after VaaNi finishes speaking. Works best with headphones."
          checked={s.handsFree}
          onChange={(v) => set({ handsFree: v })}
        />
      </section>

      <SpeechRecognitionSettings s={s} set={set} />
      <OfflineSettings s={s} set={set} Toggle={Toggle} />

      <section aria-labelledby="display-heading" className="card flex flex-col gap-4">
        <h2 id="display-heading" className="text-xl font-semibold">
          Display
        </h2>
        <Choice
          legend="Theme"
          value={s.theme}
          options={[
            { value: "dark", label: "Night (default)" },
            { value: "light", label: "Light" },
            { value: "contrast", label: "High contrast" },
          ]}
          onChange={(v) => set({ theme: v }, `Theme: ${v === "contrast" ? "high contrast" : v === "dark" ? "night" : v}.`)}
        />
        <Choice
          legend="Text size"
          value={s.textSize}
          options={[
            { value: "normal", label: "Normal" },
            { value: "large", label: "Large" },
            { value: "xlarge", label: "Extra large" },
          ]}
          onChange={(v) => set({ textSize: v }, `Text size: ${v === "xlarge" ? "extra large" : v}.`)}
        />
      </section>

      <section id="privacy" aria-labelledby="privacy-heading" className="card flex flex-col gap-2">
        <h2 id="privacy-heading" className="text-xl font-semibold">
          Voice and privacy
        </h2>
        <ul className="ml-5 list-disc space-y-1">
          {VOICE_PRIVACY_DETAILS.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </section>

      <p className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn"
          onClick={() => {
            set({ onboarded: false }, "Opening the audio tour.");
            router.push("/");
          }}
        >
          Replay the audio tour
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => set({ ...DEFAULT_SETTINGS, onboarded: s.onboarded }, "Settings reset to defaults.")}
        >
          Reset to defaults
        </button>
      </p>
    </div>
  );
}
