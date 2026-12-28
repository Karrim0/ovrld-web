import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/providers/AppProviders";
import { APP_CONFIG } from "@/config/app";
import { STORAGE_KEYS } from "@/config/storage";
import { getServerLanguage } from "@/lib/localization/server";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: APP_CONFIG.name,
    template: `%s · ${APP_CONFIG.name}`,
  },
  description: APP_CONFIG.englishDescription,
  applicationName: APP_CONFIG.name,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black",
    title: APP_CONFIG.name,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7faf8" },
    { media: "(prefers-color-scheme: dark)", color: "#07100d" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const themeBootstrap = `
(function () {
  try {
    var root = document.documentElement;
    var theme = localStorage.getItem("${STORAGE_KEYS.theme}") || localStorage.getItem("${STORAGE_KEYS.legacyTheme}");
    if (theme !== "light" && theme !== "dark") {
      theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    localStorage.setItem("${STORAGE_KEYS.theme}", theme);
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.dataset.gcTheme = theme;
    root.style.colorScheme = theme;
  } catch (_) {}
})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const language = await getServerLanguage();
  const dir = language === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={language === "ar" ? "ar-EG" : "en"}
      dir={dir}
      data-gc-language={language}
      suppressHydrationWarning
      className="light h-full antialiased"
      data-scroll-behavior="smooth"
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <AppProviders initialLanguage={language}>{children}</AppProviders>
      </body>
    </html>
  );
}
