import assert from "node:assert/strict";
import { test } from "node:test";

import { describeDevice, formatIpAddress } from "@/features/security/describe-session";

const WEBKIT = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
const BLINK = "AppleWebKit/537.36 (KHTML, like Gecko)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K)";

test("recognizes browsers and devices that imitate others", () => {
  const cases = {
    "Safari on iPhone": `${IPHONE} ${WEBKIT} Version/18.5 Mobile/15E148 Safari/604.1`,
    "Chrome on iPhone": `${IPHONE} ${WEBKIT} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`,
    "Firefox on iPhone": `${IPHONE} ${WEBKIT} FxiOS/140.0 Mobile/15E148 Safari/605.1.15`,
    "Safari on iPad": `Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) ${WEBKIT} Version/18.5 Mobile/15E148 Safari/604.1`,
    "Safari on Mac": `${MAC} ${WEBKIT} Version/18.5 Safari/605.1.15`,
    "Chrome on Mac": `${MAC} ${BLINK} Chrome/140.0.0.0 Safari/537.36`,
    "Edge on Windows": `${WINDOWS} ${BLINK} Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0`,
    "Opera on Windows": `${WINDOWS} ${BLINK} Chrome/140.0.0.0 Safari/537.36 OPR/120.0.0.0`,
    "Chrome on Android": `${ANDROID} ${BLINK} Chrome/140.0.0.0 Mobile Safari/537.36`,
    "Samsung Internet on Android": `${ANDROID} ${BLINK} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`,
    "Chrome on ChromeOS": `Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ${BLINK} Chrome/140.0.0.0 Safari/537.36`,
    "Firefox on Linux":
      "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
  };
  for (const [expected, userAgent] of Object.entries(cases)) {
    assert.equal(describeDevice(userAgent), expected);
  }
});

test("names only what it recognizes", () => {
  assert.equal(describeDevice(`${IPHONE} ${WEBKIT} Mobile/15E148`), "iPhone");
  for (const userAgent of [null, "", "curl/8.7.1"]) {
    assert.equal(describeDevice(userAgent), "Unknown device");
  }
});

test("shortens the network of an IPv6 address", () => {
  assert.equal(formatIpAddress("203.0.113.7"), "203.0.113.7");
  assert.equal(
    formatIpAddress("2001:0db8:0001:0002:0000:0000:0000:0000"),
    "2001:db8:1:2::",
  );
  const local = "0000:0000:0000:0000:0000:0000:0000:0000";
  for (const address of [null, "", local]) assert.equal(formatIpAddress(address), null);
});
