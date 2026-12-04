import { HeartHandshake, Phone } from "lucide-react";

/**
 * Verified support resources, shown by the app (never written by the AI) whenever the coach
 * notices a possible safety concern.
 */
export default function SupportResources({ message }: { message?: string }) {
  return (
    <section
      className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-slate-800 shadow-sm"
      role="region"
      aria-label="Your safety comes first"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
        <HeartHandshake className="h-5 w-5 text-amber-700" /> Your safety comes first
      </h2>
      {message && <p className="mt-2 text-sm leading-relaxed">{message}</p>}
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex items-start gap-2">
          <Phone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>In immediate danger:</strong> call your local emergency number (911 in the U.S.).
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Phone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>U.S. National Domestic Violence Hotline:</strong> call 1-800-799-7233 or text START to 88788. Free,
            confidential, 24/7.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Phone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>U.S. 988 Suicide &amp; Crisis Lifeline:</strong> call or text 988 if you&apos;re thinking about
            harming yourself or need to talk to someone now.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Phone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>Outside the U.S.:</strong>{" "}
            <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 underline">
              findahelpline.com
            </a>{" "}
            lists free, confidential helplines in your country.
          </span>
        </li>
      </ul>
    </section>
  );
}
