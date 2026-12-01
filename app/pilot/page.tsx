import type { Metadata } from "next";
import { PilotPanel } from "@/components/Pilot/PilotPanel";

export const metadata: Metadata = { title: "Pilot study tools — VaaNi" };

export default function PilotPage() {
  return <PilotPanel />;
}
