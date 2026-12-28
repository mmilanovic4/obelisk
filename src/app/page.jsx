import { Logo } from "@/components/logo";

const FIRST_PAGE = "/fitness/activities";

// The browser shows this page until the server answers. Two frames, because WebKit
// otherwise often leaves before it has painted anything.
const OPEN_FIRST_PAGE = `requestAnimationFrame(() =>
  requestAnimationFrame(() => window.location.replace("${FIRST_PAGE}")),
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
      <script dangerouslySetInnerHTML={{ __html: OPEN_FIRST_PAGE }} />
      <noscript>
        <meta httpEquiv="refresh" content={`0;url=${FIRST_PAGE}`} />
      </noscript>
    </main>
  );
}
