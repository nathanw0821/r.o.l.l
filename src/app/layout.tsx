import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import Script from "next/script";
import { headers } from "next/headers";
import { CSP_NONCE_HEADER } from "@/lib/security/csp";
import "./globals.css";
import Providers from "@/components/providers";
import AppShell from "@/components/app-shell";
import { getSiteUrl } from "@/lib/app-config";
import { isAdminUser } from "@/lib/app-config";
import { getAppSession } from "@/lib/auth";
import { RenameMainCharacterPrompt } from "@/components/rename-main-character-prompt";
import ServiceWorkerRegister from "@/components/service-worker-register";

import localFont from "next/font/local";
import { SEASONAL_FLARES, resolveSeasonAttribute } from "@/lib/season";

// The four faces are checked in under src/app/fonts (latin subsets, OFL licences alongside).
// Until 2026-10-11 they came through next/font/google, which downloads the font CSS from Google
// on every build; a throttled or odd answer from Google failed the CI build several times
// ("Cannot read properties of null (reading '1')" in the google loader). No build-time network now.
const fontVT323 = localFont({
  src: "./fonts/vt323/VT323-Regular-latin.woff2",
  weight: "400",
  variable: "--font-vt323",
  display: "swap",
});

const fontShareTechMono = localFont({
  src: "./fonts/share-tech-mono/ShareTechMono-Regular-latin.woff2",
  weight: "400",
  variable: "--font-share-tech-mono",
  display: "swap",
});

// Perk card faces (in-game-perk-card.tsx): variable files covering the weights the cards use.
const fontOswald = localFont({
  src: "./fonts/oswald/Oswald-Variable-latin.woff2",
  weight: "500 700",
  variable: "--font-oswald",
  display: "swap",
});

const fontRobotoCondensed = localFont({
  src: "./fonts/roboto-condensed/RobotoCondensed-Variable-latin.woff2",
  weight: "400 700",
  variable: "--font-roboto-condensed",
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: siteUrl ?? undefined,
  title: "R.O.L.L | Reconfiguration, Optimization & Logistics Laboratory",
  description: "Fallout 76 Vault-Tec Master Hub: B.U.I.L.D. Sandbox, P.E.R.K. Matrix, and Truth Bible Knowledge Base.",
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
    shortcut: "/favicon-v3.png"
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "R.O.L.L"
  }
};

// viewport-fit=cover lets an installed app draw under the notch and home indicator;
// globals.css pads the fixed chrome with env(safe-area-inset-*). Zoom stays enabled.
// theme-color follows the system scheme here; ThemeProvider switches it to the
// theme the visitor actually picked.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070a0f" },
    { media: "(prefers-color-scheme: light)", color: "#f4efe8" }
  ]
};

type ThemeMode = "light" | "dark" | "system";
type ColorBlindMode = "none" | "deuteranopia" | "protanopia" | "tritanopia" | "high-contrast";

function buildUiBootstrapScript(initialSeason: string) {
  const flareIds = JSON.stringify(SEASONAL_FLARES.map((f) => f.id));
  return `(() => {
    try {
      const root = document.documentElement;
      const storage = window.localStorage;
      const read = (key, fallback) => storage.getItem(key) ?? fallback;
      const theme = read("roll-theme", "dark");
      const accent = read("roll-accent", "ember");
      const colorBlind = read("roll-colorblind", "none");
      const density = read("roll-density", "compact");
      const scanlineMode = read("roll-scanline-mode", "balanced");
      const uiTone = read("roll-ui-tone", "neutral");
      const uiMode = read("roll-ui-mode", "tactical");
      const sidebarCollapsed = read("roll-sidebar-collapsed", "0");
      const seasonPref = read("roll-season", "auto");
      const seasonBgPref = read("roll-season-bg", "auto");
      const validFlares = ${flareIds};
      let seasonAttr = ${JSON.stringify(initialSeason)};
      if (seasonPref === "on") seasonAttr = "blood-moon";
      else if (seasonPref === "off") seasonAttr = "";
      else if (validFlares.includes(seasonPref)) seasonAttr = seasonPref;
      const resolvedTheme =
        theme === "light" || theme === "dark"
          ? theme
          : (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");

      root.setAttribute("data-theme", resolvedTheme);
      root.setAttribute("data-accent", accent);
      root.setAttribute("data-colorblind", colorBlind);
      root.setAttribute("data-density", density);
      root.setAttribute("data-scanlines", scanlineMode);
      root.setAttribute("data-ui-tone", uiTone);
      root.setAttribute("data-ui-mode", uiMode === "retro" ? "retro" : "tactical");
      root.setAttribute("data-sidebar-collapsed", sidebarCollapsed === "1" ? "1" : "0");
      // Phones start with the menu collapsed unless the visitor opened it this session
      // (same rule as AppShell), so the first paint already has the final height.
      const menuTouched = window.sessionStorage.getItem("roll.mobile.sidebar.touched") === "1";
      root.setAttribute("data-mobile-menu", !menuTouched || sidebarCollapsed === "1" ? "collapsed" : "open");
      root.setAttribute("data-season", seasonAttr);
      root.setAttribute("data-season-bg", seasonBgPref);
      if (read("roll-dismissed-signup-banner-perm", "") === "true" || window.sessionStorage.getItem("roll-dismissed-signup-banner-session") === "true") {
        root.setAttribute("data-guest-banner-dismissed", "1");
      }
    } catch {
      // Keep server defaults if storage is unavailable.
    }
  })();`;
}

async function DynamicShell({ children }: { children: ReactNode }) {
  let session = null;
  try {
    session = await getAppSession();
  } catch {
    // Graceful fallback if NextAuth session check fails
  }
  
  const isAdmin = isAdminUser(session?.user);
  const initialTheme: ThemeMode = "dark";
  const initialAccent = "ember";
  const initialColorBlind: ColorBlindMode = "none";
  const initialDensity = "compact";

  return (
    <Providers
      session={session}
      initialTheme={initialTheme}
      initialAccent={initialAccent}
      initialColorBlind={initialColorBlind}
      initialDensity={initialDensity}
      preferDefaults={false}
    >
      <AppShell isAdmin={isAdmin}>
        {children}
        {session?.user?.id && <RenameMainCharacterPrompt />}
      </AppShell>
    </Providers>
  );
}

function ShellLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f1113]">
      <div className="text-sm font-mono text-foreground/40 animate-pulse">
        Initializing R.O.L.L. System...
      </div>
    </div>
  );
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get(CSP_NONCE_HEADER) ?? undefined;
  const resolvedTheme: "light" | "dark" = "dark";
  const initialSeason = resolveSeasonAttribute("auto");

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme={resolvedTheme}
      data-accent="ember"
      data-colorblind="none"
      data-density="compact"
      data-scanlines="balanced"
      data-ui-tone="neutral"
      data-ui-mode="tactical"
      data-sidebar-collapsed="0"
      data-season={initialSeason}
      data-season-bg="auto"
      className={`${fontVT323.variable} ${fontShareTechMono.variable} ${fontOswald.variable} ${fontRobotoCondensed.variable}`}
    >
      <head>
        <Script
          id="ui-bootstrap"
          strategy="beforeInteractive"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: buildUiBootstrapScript(initialSeason) }}
        />
      </head>
      <body>
        <Suspense fallback={<ShellLoading />}>
          <DynamicShell>{children}</DynamicShell>
        </Suspense>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
