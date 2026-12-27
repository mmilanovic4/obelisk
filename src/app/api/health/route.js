export const dynamic = "force-dynamic";

/**
 * Liveness only. It deliberately does not query the database: a periodic query
 * would keep the Neon compute awake around the clock. An open app compares the version
 * with its own to notice an update.
 */
export function GET() {
  return Response.json({ status: "ok", version: process.env.BUILD_VERSION });
}
