import { getAuth, handleAuthRequest } from "@/lib/auth";

const handle = (request) => getAuth().handler(request);

/**
 * Better Auth serves many endpoints that Obelisk does not use, including one
 * that deletes passkeys without protecting the last one. Only these are exposed.
 */
const HANDLERS = new Map([
  ["GET /api/auth/passkey/generate-register-options", handle],
  ["POST /api/auth/passkey/verify-registration", handleAuthRequest],
  ["GET /api/auth/passkey/generate-authenticate-options", handle],
  ["POST /api/auth/passkey/verify-authentication", handleAuthRequest],
  ["POST /api/auth/sign-out", handle],
]);

function handler(request) {
  const { pathname } = new URL(request.url);
  const handleRequest = HANDLERS.get(`${request.method} ${pathname}`);
  return handleRequest?.(request) ?? new Response(null, { status: 404 });
}

export { handler as GET, handler as POST };
