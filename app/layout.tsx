import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Sidebar from "@/components/Sidebar";
import { AuthProvider } from "@/components/AuthProvider";
import { MilestoneWatcher } from "@/components/Milestones";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "Speech Analyzer | Public Speaking Coach",
  description:
    "Record a practice speech and get AI-powered coaching on your message, voice, pace, and confidence.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Dark by default. The theme script switches it before React loads, so hydration warnings there are expected.
    <html lang="en" className={`${inter.variable} dark`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans">
        <AuthProvider>
          <div className="flex min-h-screen flex-col md:flex-row">
            <Sidebar />
            <main className="flex-1 overflow-x-hidden">
              <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">{children}</div>
            </main>
          </div>
          <MilestoneWatcher />
        </AuthProvider>
      </body>
    </html>
  );
}
