import localFont from "next/font/local";

import { AppUpdates } from "@/components/app-updates";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getThemeColor } from "@/lib/theme-color";

import "./globals.css";

const geist = localFont({
  src: "./fonts/Geist-Variable.woff2",
  weight: "100 900",
  variable: "--font-geist",
});

// Only a few pages show technical values, so it is not preloaded.
const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Regular.woff2",
  weight: "400",
  variable: "--font-jetbrains-mono",
  preload: false,
  adjustFontFallback: false,
});

export const metadata = {
  title: { default: "Obelisk", template: "%s · Obelisk" },
  icons: { icon: "/logo.svg", apple: "/apple-touch-icon.png" },
  // The "default" status bar is readable in both themes. A translucent one always has
  // white text.
  appleWebApp: { title: "Obelisk", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport = {
  // The layout keeps clear of notches and the home indicator with safe-area insets.
  viewportFit: "cover",
  themeColor: getThemeColor("SYSTEM"),
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geist.variable} ${jetbrainsMono.variable}`}>
      <body className="antialiased">
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster />
        <AppUpdates />
      </body>
    </html>
  );
}
