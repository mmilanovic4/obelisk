"use client";

import { useEffect } from "react";
import { toast } from "sonner";

async function isOutdated() {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    const { version } = await response.json();
    return !!version && version !== process.env.BUILD_VERSION;
  } catch {
    return false; // Offline: the next check finds out.
  }
}

/**
 * Registers the service worker and offers to reload after an update. Navigating already
 * loads a new version, but an installed app can stay on one page for days. It does not
 * reload by itself, because that would discard an unfinished form.
 */
export function AppUpdates() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker
      ?.register("/sw.js", { updateViaCache: "none" })
      .catch(() => {}); // Only the offline page depends on it.

    async function check() {
      if (document.visibilityState !== "visible" || !(await isOutdated())) return;
      toast("A new version is available.", {
        id: "app-update",
        duration: Infinity,
        cancel: { label: "Later" }, // Until the app is opened the next time.
        action: { label: "Reload", onClick: () => window.location.reload() },
      });
    }
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  return null;
}
