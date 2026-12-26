import { z } from "zod";

/**
 * The exact origin of the site. Only localhost may use plain HTTP, because
 * browsers offer passkeys on no other insecure origin and the session cookie
 * would travel unprotected.
 */
export const originSchema = z.string().refine((value) => {
  if (!URL.canParse(value)) return false;
  const { origin, protocol, hostname } = new URL(value);
  const isLocal = hostname === "localhost" || hostname.endsWith(".localhost");
  return value === origin && (protocol === "https:" || (protocol === "http:" && isLocal));
}, "Use an exact HTTPS origin such as https://obelisk.example.ts.net, without a path or a trailing slash. Only localhost may use http.");
