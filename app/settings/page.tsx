import type { Metadata } from "next";
import { SettingsForm } from "@/components/Settings/SettingsForm";

export const metadata: Metadata = { title: "Settings — VaaNi" };

export default function SettingsPage() {
  return <SettingsForm />;
}
