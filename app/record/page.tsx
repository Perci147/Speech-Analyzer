"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** The old address for practice. Keeps existing links and bookmarks working. */
export default function RecordRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/practice${window.location.search}`);
  }, [router]);
  return (
    <div className="flex items-center justify-center py-32 text-slate-500">
      <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Opening the Practice Studio…
    </div>
  );
}
