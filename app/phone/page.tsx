import type { Metadata } from "next";
import { PhoneSimulator } from "@/components/Phone/PhoneSimulator";
import { QUESTIONS_PER_CALL, PHONE_TOPICS } from "@/lib/phone/ivr";

export const metadata: Metadata = { title: "Practise by phone — VaaNi" };

// The number is shown only when a school has set up the line (docs/PHONE.md).
const NUMBER = process.env.NEXT_PUBLIC_PHONE_NUMBER?.trim();

export default function PhonePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Practise by phone</h1>
        <p className="text-lg">
          No smartphone or no internet? Practise maths on any phone, even a basic keypad phone. You hear {QUESTIONS_PER_CALL} questions
          and answer on the keypad.
        </p>
      </div>

      <section aria-labelledby="how-heading" className="card flex flex-col gap-2">
        <h2 id="how-heading" className="text-xl font-semibold">
          How it works
        </h2>
        {NUMBER ? (
          <p className="text-lg" data-testid="phone-number">
            Give a missed call to <a href={`tel:${NUMBER.replace(/\s/g, "")}`} className="link">{NUMBER}</a>. The call is cut, so it costs
            you nothing, and VaaNi calls you back.
          </p>
        ) : (
          <p className="text-lg" data-testid="phone-number">
            Your school has not set up a VaaNi phone number yet. Ask your teacher. Until then, you can try the call on this page.
          </p>
        )}
        <ol className="list-decimal pl-6">
          <li>Choose a topic: {PHONE_TOPICS.map((t) => `${t.key} for ${t.en}`).join(", ")}. Press 9 for Hindi instructions.</li>
          <li>Type each answer on the keypad, then press hash.</li>
          <li>For a decimal point, press star. For a fraction or a ratio, press star twice between the numbers: 3, star, star, 4 means 3 over 4.</li>
          <li>Press hash alone to hear the question again, or star then hash for a hint.</li>
          <li>Wrong the first time? You get a hint and one more try. At the end you hear your score.</li>
        </ol>
        <p>Your phone number is not saved. The call does not change your progress in this app.</p>
      </section>

      <PhoneSimulator />
    </div>
  );
}
