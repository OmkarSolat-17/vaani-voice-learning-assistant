import type { Metadata } from "next";
import Link from "next/link";
import { DemoPlayer } from "@/components/Demo/DemoPlayer";
import { buildDemo, demoMs } from "@/lib/demo/script";
import { demoGujarati } from "@/lib/demo/gujarati";

export const metadata: Metadata = { title: "Demo: Asha's three moments — VaaNi" };

// Demo mode for judges: Asha's story in about three minutes. VaaNi's side is
// produced by the real engines when the site is built, not written by hand.
export default function DemoPage() {
  const moments = buildDemo(demoGujarati());
  return (
    <div className="wide-page flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Demo: Asha&apos;s three moments</h1>
        <p className="max-w-3xl text-lg">
          Asha is in Class 9. She is blind and studies in Gujarati medium. She can follow a lesson by ear, but graphs and
          long working on the blackboard have always shut her out. Here are three moments with VaaNi.
        </p>
        <p className="max-w-3xl text-sm text-muted">
          Asha is a made-up student based on what teachers of blind students describe; her lines are acted by the
          device&apos;s voice. Every reply from VaaNi is produced by the same Audio Graph, step checker and Gujarati lesson
          that students use. Gujarati text is a draft awaiting review by a native speaker.{" "}
          <Link href="/guide" className="link">
            Prefer to try it with your own hands? Use the 3-step guide.
          </Link>
        </p>
      </div>
      <DemoPlayer moments={moments} totalSeconds={Math.round(demoMs(moments) / 1000)} />
    </div>
  );
}
