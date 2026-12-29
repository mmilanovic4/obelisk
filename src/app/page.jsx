import { Logo } from "@/components/logo";
import { HOME_PATH } from "@/lib/href";

// The browser shows this page until the server answers. Two frames, because WebKit
// otherwise often leaves before it has painted anything.
const OPEN_HOME = `requestAnimationFrame(() =>
  requestAnimationFrame(() => window.location.replace("${HOME_PATH}")),
);`;

// The background_color of the manifest.
export const viewport = { themeColor: "#142b50" };

/**
 * A static splash screen. The first page waits for the database before it sends
 * anything, because its HTTP status depends on the session.
 */
export default function StartPage() {
  return (
    <main
      role="status"
      aria-label="Loading"
      className="flex min-h-svh items-center justify-center bg-[#142b50]"
    >
      <Logo className="size-28" />
      <script dangerouslySetInnerHTML={{ __html: OPEN_HOME }} />
      <noscript>
        <meta httpEquiv="refresh" content={`0;url=${HOME_PATH}`} />
      </noscript>
    </main>
  );
}
