import type { Metadata } from "next";
import { PageReader } from "@/components/Reader/PageReader";

export const metadata: Metadata = { title: "Read a page — VaaNi" };

// Textbook camera reader: photograph a page, hear it read and explained.
export default function ReadPage() {
  return <PageReader />;
}
