import {
  Briefcase,
  GlassWater,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Presentation,
  Rocket,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface ScenarioVisual {
  icon: LucideIcon;
  /** Soft tile behind the icon. */
  tile: string;
  /** Icon color on white. */
  accent: string;
}

// Full class names are written out so Tailwind keeps them.
const VISUALS: Record<string, ScenarioVisual> = {
  "job-interview": { icon: Briefcase, tile: "bg-blue-100 text-blue-600", accent: "text-blue-600" },
  "sales-pitch": { icon: Handshake, tile: "bg-amber-100 text-amber-700", accent: "text-amber-700" },
  "keynote-presentation": { icon: Megaphone, tile: "bg-indigo-100 text-indigo-600", accent: "text-indigo-600" },
  "elevator-pitch": { icon: Users, tile: "bg-sky-100 text-sky-600", accent: "text-sky-600" },
  "investor-pitch": { icon: Rocket, tile: "bg-violet-100 text-violet-600", accent: "text-violet-600" },
  "team-meeting": { icon: MessagesSquare, tile: "bg-teal-100 text-teal-600", accent: "text-teal-600" },
  "boardroom-presentation": { icon: Presentation, tile: "bg-emerald-100 text-emerald-700", accent: "text-emerald-700" },
  "academic-presentation": { icon: GraduationCap, tile: "bg-cyan-100 text-cyan-600", accent: "text-cyan-600" },
  toast: { icon: GlassWater, tile: "bg-rose-100 text-rose-600", accent: "text-rose-600" },
  "difficult-conversation": { icon: HeartHandshake, tile: "bg-orange-100 text-orange-600", accent: "text-orange-600" },
  "general-public-speaking": { icon: MessageCircle, tile: "bg-slate-200 text-slate-700", accent: "text-slate-700" },
};

const FALLBACK: ScenarioVisual = { icon: MessageCircle, tile: "bg-slate-200 text-slate-700", accent: "text-slate-700" };

export function scenarioVisual(id: string | undefined): ScenarioVisual {
  return (id && VISUALS[id]) || FALLBACK;
}
