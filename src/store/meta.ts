import type { Metadata } from "next";
import type { Lang } from "./i18n";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://reeta-eg.com";

/** What a page is called and described as when it doesn't say otherwise. */
export const SITE_META: Record<Lang, { title: string; description: string }> = {
  en: {
    title: "Reeta · Nuts, coated in love",
    description: "Almonds, cashews, hazelnuts, pecans and peanuts coated in chocolate, caramel and lotus. Order online, delivered across Cairo and Giza.",
  },
  ar: {
    title: "ريتا · مكسرات متغطية بالحب",
    description: "لوز وكاجو وبندق وبيكان وسوداني بالشوكولاتة والكراميل واللوتس. اطلب أونلاين والتوصيل في القاهرة والجيزة.",
  },
};

/** The picture shown when a link is shared (WhatsApp, Facebook...). */
export const SHARE_IMAGE = { url: "/brand/share.jpg", width: 1200, height: 630, alt: "Reeta" };

/** Title, description, canonical and hreflang links for a store page. `path` is the English path. */
export function pageMeta({ lang, title, description, path, image }: { lang: Lang; title?: string; description?: string; path: string; image?: string | null }): Metadata {
  const en = path;
  const ar = path === "/" ? "/ar" : `/ar${path}`;
  const desc = description || SITE_META[lang].description;
  return {
    // A key set to undefined would wipe the layout's default title, so it's only there when the page has its own.
    ...(title ? { title } : {}),
    description: desc,
    alternates: { canonical: lang === "en" ? en : ar, languages: { en, ar, "x-default": en } },
    openGraph: {
      title: title ?? SITE_META[lang].title,
      description: desc,
      url: lang === "en" ? en : ar,
      siteName: "Reeta",
      locale: lang === "en" ? "en_US" : "ar_EG",
      type: "website",
      images: image ? [{ url: image }] : [SHARE_IMAGE],
    },
  };
}
