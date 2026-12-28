/*
 * User agents imitate each other, so the order matters: Edge also claims to be Chrome,
 * and Chrome claims to be Safari.
 */
const BROWSERS = [
  [/\bEdg(e|A|iOS)?\//, "Edge"],
  [/\b(OPR|OPiOS|Opera)\//, "Opera"],
  [/\bSamsungBrowser\//, "Samsung Internet"],
  [/\b(Firefox|FxiOS)\//, "Firefox"],
  [/\b(Chrome|CriOS)\//, "Chrome"],
  [/\bSafari\//, "Safari"],
];

const DEVICES = [
  [/\biPhone\b/, "iPhone"],
  [/\biPad\b/, "iPad"],
  [/\bAndroid\b/, "Android"],
  [/\bWindows\b/, "Windows"],
  [/\bCrOS\b/, "ChromeOS"],
  [/\bMacintosh\b/, "Mac"],
  [/\bLinux\b/, "Linux"],
];

const recognize = (names, userAgent) =>
  names.find(([pattern]) => pattern.test(userAgent))?.[1];

/** An estimate such as "Safari on iPhone". An app installed on iOS names no browser. */
export function describeDevice(userAgent) {
  const names = [BROWSERS, DEVICES].map((list) => recognize(list, userAgent ?? ""));
  return names.filter(Boolean).join(" on ") || "Unknown device";
}

/**
 * Better Auth keeps only the network of an IPv6 address, with zeros for the rest. That
 * leaves nothing of the address of this machine, which only appears in development.
 */
export function formatIpAddress(address) {
  if (!address?.includes(":")) return address || null;
  const network = new URL(`http://[${address}]`).hostname.slice(1, -1);
  return network === "::" ? null : network;
}
