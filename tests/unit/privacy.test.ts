import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRIVACY_SHORT, VOICE_PRIVACY_DETAILS } from "@/lib/privacy/notice";

describe("privacy wording", () => {
  it("is honest that browser speech recognition may use the vendor's service", () => {
    expect(PRIVACY_SHORT).toMatch(/browser's speech service/);
    expect(VOICE_PRIVACY_DETAILS.join(" ")).toMatch(/Google or Microsoft/);
  });

  it("no file claims audio never leaves the device", () => {
    for (const f of ["README.md", "ACCESSIBILITY.md", "app/layout.tsx", "components/Progress/ProgressDashboard.tsx"]) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/speech recognition runs in the browser and only the text is used/);
      expect(text, f).not.toMatch(/no audio recordings stored\./i);
    }
  });

  it("says sharing with a teacher is opt-in and leaves out recordings and transcripts", () => {
    const all = VOICE_PRIVACY_DETAILS.join(" ");
    expect(all).toMatch(/Nothing goes to a teacher unless you choose/);
    expect(all).toMatch(/never recordings or what you said/);
  });
});
