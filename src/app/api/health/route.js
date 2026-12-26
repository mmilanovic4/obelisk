export const dynamic = "force-dynamic";

/**
 * Liveness only. It deliberately does not query the database: a periodic query
 * would keep the Neon compute awake around the clock.
 */
export function GET() {
  return Response.json({ status: "ok" });
}
