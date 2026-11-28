import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { StoreShell } from "./components/shell";
import type { Lang } from "./i18n";
import { SITE_META, SITE_URL } from "./meta";
import { PHONE_LANGUAGE_SCRIPT } from "./phone-language";

export const storeViewport: Viewport = { themeColor: "#f2d0e3", viewportFit: "cover" };

export function storeMetadata(lang: Lang): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_META[lang].title, template: "%s · Reeta" },
    description: SITE_META[lang].description,
    icons: { icon: "/brand/favicon.png", apple: "/brand/apple-touch-icon.png" },
  };
}

export function StoreRootLayout({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="antialiased">
      <body className="min-h-screen">
        {lang === "en" && <script dangerouslySetInnerHTML={{ __html: PHONE_LANGUAGE_SCRIPT }} />}
        <StoreShell lang={lang}>{children}</StoreShell>
      </body>
    </html>
  );
}
