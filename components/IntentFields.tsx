"use client";

import { Check } from "lucide-react";
import { COME_ACROSS_OPTIONS, KEY_MESSAGE_MAX } from "@/lib/preferences";
import type { SpeakingIntent } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "What do you want them to understand?" and "How do you want to come across?" */
export default function IntentFields({
  intent,
  onChange,
  disabled,
}: {
  intent: SpeakingIntent;
  onChange: (next: SpeakingIntent) => void;
  disabled?: boolean;
}) {
  const chosen = intent.comeAcross ?? [];
  const toggle = (option: string) =>
    onChange({
      ...intent,
      comeAcross: chosen.includes(option) ? chosen.filter((c) => c !== option) : [...chosen, option].slice(0, 4),
    });

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="keyMessage" className="block text-sm font-medium text-slate-700">
          What do you want them to understand? <span className="font-normal text-slate-400">(Optional)</span>
        </label>
        <textarea
          id="keyMessage"
          value={intent.keyMessage ?? ""}
          onChange={(e) => onChange({ ...intent, keyMessage: e.target.value.slice(0, KEY_MESSAGE_MAX) })}
          disabled={disabled}
          rows={2}
          placeholder='In your own words. For example: "I need quiet time after work, and it is not about you."'
          className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
        />
        <p className="text-xs text-slate-500">The coach checks whether this came through, before anything else.</p>
      </div>

      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="text-sm font-medium text-slate-700">
          How do you want to come across? <span className="font-normal text-slate-400">(Pick up to 4)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {COME_ACROSS_OPTIONS.map((option) => {
            const on = chosen.includes(option);
            return (
              <button
                key={option}
                type="button"
                onClick={() => toggle(option)}
                aria-pressed={on}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition disabled:opacity-60",
                  on ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                {on && <Check className="h-3.5 w-3.5" />}
                {option}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
