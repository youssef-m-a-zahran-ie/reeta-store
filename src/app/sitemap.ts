import type { MetadataRoute } from "next";
import { getBundles } from "@/store/data";
import { SITE_URL } from "@/store/meta";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const bundles = await getBundles();
  const paths = [
    "/",
    "/shop",
    "/bundles",
    "/about",
    "/contact",
    ...bundles.map((b) => `/bundles/${b.slug}`),
  ];
  return paths.map((p) => ({
    url: `${SITE_URL}${p === "/" ? "" : p}`,
    alternates: { languages: { en: `${SITE_URL}${p === "/" ? "" : p}`, ar: `${SITE_URL}/ar${p === "/" ? "" : p}` } },
  }));
}
