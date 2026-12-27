/** Splits #RRGGBB into its red, green and blue values from 0 to 255. */
export const toChannels = (hex) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

export const fromChannels = (channels) =>
  `#${channels
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();

/** Moves a color towards another one, by a share between 0 and 1. */
export function mix(hex, other, share) {
  const target = toChannels(other);
  return fromChannels(
    toChannels(hex).map((channel, index) => channel + (target[index] - channel) * share),
  );
}

function luminance(hex) {
  const [red, green, blue] = toChannels(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The contrast ratio of WCAG, from 1 to 21. */
export function contrast(a, b) {
  const [darker, lighter] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Accepts six or three digits, with or without the leading #. Returns #RRGGBB, or
 * null when the text is not a color.
 */
export function parseHex(text) {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim())?.[1];
  if (!digits) return null;
  const full = digits.length === 3 ? digits.replace(/./g, "$&$&") : digits;
  return `#${full.toUpperCase()}`;
}

/** The hue is in degrees, the saturation and lightness in percent. */
export function hexToHsl(hex) {
  const [red, green, blue] = toChannels(hex).map((channel) => channel / 255);
  const max = Math.max(red, green, blue);
  const range = max - Math.min(red, green, blue);
  const lightness = max - range / 2;
  if (!range) return { hue: 0, saturation: 0, lightness: lightness * 100 };
  const sextant =
    max === red
      ? ((green - blue) / range + 6) % 6
      : max === green
        ? (blue - red) / range + 2
        : (red - green) / range + 4;
  return {
    hue: sextant * 60,
    saturation: (range / (1 - Math.abs(2 * lightness - 1))) * 100,
    lightness: lightness * 100,
  };
}

export function hslToHex({ hue, saturation, lightness }) {
  const light = lightness / 100;
  const reach = (saturation / 100) * Math.min(light, 1 - light);
  const channel = (offset) => {
    const position = (offset + hue / 30) % 12;
    return light - reach * Math.max(-1, Math.min(position - 3, 9 - position, 1));
  };
  return fromChannels([channel(0), channel(8), channel(4)].map((value) => value * 255));
}
