"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useAnnouncer } from "@/components/AccessibleUI/Announcer";
import type { Settings } from "@/lib/settings/settings";
import {
  describeOffline,
  installStore,
  offlineStore,
  promptInstall,
  refreshOfflineState,
  saveForOffline,
} from "@/lib/offline/offline";
import { browserSavesData, useOnline } from "@/lib/offline/useOnline";
import {
  describeOnDevice,
  installOnDevice,
  onDeviceStatus,
  type OnDeviceStatus,
} from "@/lib/speech/onDevice";

type Set = (patch: Partial<Settings>, message?: string) => void;

export function SpeechRecognitionSettings({ s, set }: { s: Settings; set: Set }) {
  const announce = useAnnouncer();
  const [status, setStatus] = useState<OnDeviceStatus | null>(null);
  useEffect(() => {
    let alive = true;
    // A browser that never answers counts as "not available" after 3 seconds.
    const timer = window.setTimeout(() => alive && setStatus((v) => v ?? "unavailable"), 3000);
    void onDeviceStatus(s.lang).then((x) => alive && setStatus(x));
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [s.lang]);

  const download = async () => {
    setStatus("downloading");
    announce("Downloading the speech pack. This happens once.");
    const ok = await installOnDevice(s.lang);
    const next = await onDeviceStatus(s.lang);
    setStatus(ok ? "available" : next);
    announce(ok ? "Done. Speech is now recognised on this device." : "The download didn't finish. Try again later.");
  };

  return (
    <section aria-labelledby="stt-heading" className="card flex flex-col gap-3">
      <h2 id="stt-heading" className="text-xl font-semibold">
        Speech recognition
      </h2>
      <p data-testid="on-device-status">{status ? describeOnDevice(status) : "On-device speech recognition works in Chrome 139 or newer. Finding out about this browser."}</p>
      {status === "downloadable" ? (
        <p>
          <button type="button" className="btn btn-primary" onClick={download}>
            Download speech for this language
          </button>
        </p>
      ) : null}
      <fieldset>
        <legend className="font-semibold">When speech can&apos;t be recognised on this device</legend>
        <div className="mt-2 flex flex-col gap-2">
          {(
            [
              ["prefer", "Use the browser's speech service (needs internet)"],
              ["only", "Don't listen: keep my voice on this device, I'll type instead"],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="flex items-start gap-3">
              <input
                type="radio"
                name="speech-on-device"
                className="mt-1 h-6 w-6 shrink-0 accent-[var(--accent)]"
                checked={s.speechOnDevice === v}
                onChange={() => set({ speechOnDevice: v }, v === "only" ? "Your voice stays on this device." : "Browser speech service allowed.")}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

export function OfflineSettings({ s, set, Toggle }: { s: Settings; set: Set; Toggle: ToggleLike }) {
  const announce = useAnnouncer();
  const online = useOnline();
  const state = useSyncExternalStore(offlineStore.subscribe, offlineStore.get, offlineStore.server);
  const canInstall = useSyncExternalStore(installStore.subscribe, installStore.get, installStore.server);
  const [saveData, setSaveData] = useState(false);
  useEffect(() => {
    void refreshOfflineState();
    // Client-only browser hint, read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaveData(browserSavesData());
  }, []);
  const last = state.kind === "ready" || state.kind === "error" ? state.kind : null;
  useEffect(() => {
    if (last) announce(describeOffline(offlineStore.get()));
  }, [announce, last]);

  return (
    <section aria-labelledby="offline-heading" className="card flex flex-col gap-3">
      <h2 id="offline-heading" className="text-xl font-semibold">
        Offline and data
      </h2>
      <p data-testid="offline-status">{describeOffline(state)}</p>
      <p className="text-sm text-muted">
        Offline, every lesson, practice question, revision and the Maths Lab still work, and questions are answered
        from the lesson. Your progress is always kept on this device.
      </p>
      <p className="flex flex-wrap gap-2">
        {state.kind !== "unsupported" ? (
          <button
            type="button"
            className="btn"
            disabled={!online || state.kind === "saving"}
            onClick={() => {
              announce("Saving every lesson for offline use.");
              void saveForOffline();
            }}
          >
            {state.kind === "ready" ? "Save again (update)" : "Save for offline now"}
          </button>
        ) : null}
        {canInstall ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => announce((await promptInstall()) ? "VaaNi is being added to your home screen." : "Not installed.")}
          >
            Install VaaNi as an app
          </button>
        ) : null}
      </p>
      <p className="text-sm text-muted">
        To add VaaNi to the home screen yourself: in Chrome on Android open the browser menu and choose Add to home
        screen or Install app; on iPhone, in Safari, open Share and choose Add to Home Screen.
      </p>
      <Toggle
        label="Data saver"
        description={`No AI requests and nothing downloaded in the background; questions are answered from the lesson.${
          saveData ? " Your browser is asking to save data, so lessons are only saved for offline when you press Save." : ""
        }`}
        checked={s.dataSaver}
        onChange={(v) => set({ dataSaver: v }, v ? "Data saver on." : "Data saver off.")}
      />
    </section>
  );
}

type ToggleLike = (p: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) => React.ReactNode;
