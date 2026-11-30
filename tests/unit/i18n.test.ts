import { describe, expect, it } from "vitest";
import { strings, t, uiLangFrom } from "@/lib/i18n/strings";

describe("i18n", () => {
  it("maps speech languages to UI languages", () => {
    expect(uiLangFrom("hi-IN")).toBe("hi");
    expect(uiLangFrom("en-IN")).toBe("en");
    expect(uiLangFrom(undefined)).toBe("en");
    expect(uiLangFrom("gu-IN")).toBe("gu");
  });

  it("translates and falls back to English for missing keys", () => {
    expect(t("lessonsHeading", "hi")).toBe("सभी पाठ");
    expect(t("intro", "hi")).toBe(strings.intro);
    expect(t("intro")).toBe(strings.intro);
    expect(t("lessonsHeading", "gu")).toBe("બધા પાઠ");
    expect(t("intro", "gu")).toBe(strings.intro);
  });

  it("has no empty strings", () => {
    for (const v of Object.values(strings)) expect(v.trim()).not.toBe("");
  });
});
