export default function manifest() {
  return {
    id: "/",
    name: "Obelisk",
    short_name: "Obelisk",
    description: "A private dashboard for personal data.",
    lang: "en",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // The navy of the logo suits both themes. It only shows while the app starts;
    // afterwards the theme-color of the page applies.
    background_color: "#142b50",
    theme_color: "#142b50",
    icons: [
      { src: "/logo.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
