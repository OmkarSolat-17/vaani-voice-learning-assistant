import type { Metadata } from "next";
import { MathsLab } from "@/components/Lab/MathsLab";

export const metadata: Metadata = { title: "Audio Maths Lab — VaaNi" };

export default function LabPage() {
  return <MathsLab />;
}
