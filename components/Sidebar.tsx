"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, CalendarDays, LayoutDashboard, LogIn, LogOut, Mic, Moon, SlidersHorizontal, Sun, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { setThemeChoice, useIsDark } from "@/lib/theme";
import { useAuth } from "@/components/AuthProvider";

const links = [
  { href: "/", label: "Coach", icon: LayoutDashboard },
  { href: "/practice", label: "Practice Studio", short: "Practice", icon: Mic },
  { href: "/history", label: "Progress", icon: CalendarDays },
  { href: "/phrasebook", label: "Phrasebook", short: "Phrases", icon: BookOpen },
  { href: "/settings", label: "Preferences", short: "Settings", icon: SlidersHorizontal },
];

function useSignOut() {
  const { signOut } = useAuth();
  const router = useRouter();
  return async () => {
    await signOut();
    router.push("/");
    router.refresh();
  };
}

/** Phones: a light/dark icon button in the top bar. Shows what you'll switch to. */
function ThemeIconButton() {
  const dark = useIsDark();
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={() => setThemeChoice(dark ? "light" : "dark")}
      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 md:hidden"
      aria-label={label}
      title={label}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

/** Desktop: a labeled "Dark mode" on/off switch at the bottom of the sidebar. */
function DarkModeSwitch() {
  const dark = useIsDark();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={() => setThemeChoice(dark ? "light" : "dark")}
      className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
    >
      <span className="flex items-center gap-2">
        {dark ? <Moon className="h-4 w-4 text-blue-500" /> : <Sun className="h-4 w-4 text-amber-500" />}
        Dark mode
      </span>
      <span
        className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", dark ? "bg-blue-600" : "bg-slate-300")}
        aria-hidden
      >
        <span
          className={cn(
            "keep-light absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
            dark ? "left-[18px]" : "left-0.5"
          )}
        />
      </span>
    </button>
  );
}

/** Compact account control for the mobile top bar. */
function MobileAccount() {
  const { configured, user, loading } = useAuth();
  const handleSignOut = useSignOut();
  if (!configured || loading) return null;
  if (user) {
    return (
      <button
        type="button"
        onClick={handleSignOut}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 md:hidden"
      >
        <LogOut className="h-3.5 w-3.5" /> Sign out
      </button>
    );
  }
  return (
    <Link
      href="/login"
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 md:hidden"
    >
      <LogIn className="h-3.5 w-3.5" /> Sign in
    </Link>
  );
}

/** Account panel at the bottom of the desktop sidebar. */
function DesktopAccount() {
  const { configured, user, loading } = useAuth();
  const handleSignOut = useSignOut();
  if (!configured) return null;

  if (loading) return <div className="h-[92px] animate-pulse rounded-lg bg-slate-100" />;

  if (user) {
    const email = user.email ?? "Your account";
    return (
      <div className="rounded-lg border border-slate-200 p-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold uppercase text-white">
            {email.charAt(0)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900" title={email}>
              {email}
            </p>
            <p className="text-xs text-slate-500">Signed in</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <p className="text-sm font-medium text-slate-900">Practicing as a guest</p>
      <p className="mt-0.5 text-xs text-slate-500">Create a free account to keep your history on any device.</p>
      <div className="mt-3 flex gap-2">
        <Link
          href="/signup"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <UserPlus className="h-3.5 w-3.5" /> Sign up
        </Link>
        <Link
          href="/login"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogIn className="h-3.5 w-3.5" /> Sign in
        </Link>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white md:sticky md:top-0 md:h-screen md:w-64 md:border-b-0 md:border-r">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30">
          <Mic className="h-5 w-5" />
        </div>
        <div>
          <p className="text-base font-semibold leading-tight text-slate-900">Speech Analyzer</p>
          <p className="text-xs text-slate-500">Your public speaking coach</p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <ThemeIconButton />
          <MobileAccount />
        </div>
      </div>

      <nav className="flex gap-1 px-3 pb-3 md:flex-col md:pb-0">
        {links.map(({ href, label, short, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/practice" && pathname.startsWith("/record"));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                // Phones: four equal icon-over-label tabs. Desktop: a vertical list.
                "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 text-xs font-medium transition-colors md:flex-none md:flex-row md:gap-3 md:px-3 md:py-2.5 md:text-sm",
                active
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate md:hidden">{short ?? label}</span>
              <span className="hidden md:inline">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden space-y-3 px-5 py-5 md:block">
        <DarkModeSwitch />
        <DesktopAccount />
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
          <p className="font-medium text-slate-700">Tip</p>
          <p className="mt-1">
            Small, regular practice beats one big rehearsal. Even one minute out loud today counts.
          </p>
        </div>
      </div>
    </aside>
  );
}
