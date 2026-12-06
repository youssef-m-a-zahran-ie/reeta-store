import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getBundles, getContent, getFaqs, getPage, getProducts, getSettings } from "../data";
import { MenuSection } from "../menu/section";
import { dict, href, loc, type Lang } from "../i18n";
import { BundleCard } from "../components/bundle-card";
import { waLink } from "../components/whatsapp";
import { ContactForm } from "../components/contact-form";
import { RichText } from "../components/rich-text";
import { EmptyOrbit, OrbitDecor } from "../components/orbit-decor";
import { SectionHead } from "./home";

function PageTop({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="dot-grid relative overflow-hidden bg-blush px-4 pt-14 pb-12 md:px-6 md:pt-20 md:pb-16">
      <OrbitDecor />
      <div className="page-rise relative mx-auto grid max-w-[1200px] gap-3 md:pe-[34%]">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="text-[40px] leading-[1.05] font-semibold md:text-[64px]">{title}</h1>
        {text && <p className="max-w-2xl text-lg text-cocoa/85">{text}</p>}
      </div>
    </div>
  );
}

/* ---------- Shop ---------- */
export async function ShopView({
  lang,
  category,
  searchParams,
}: {
  lang: Lang;
  category: string | null;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  // The shop is the menu: one plate per product, each with its options (Flavor, Pack…).
  if (category) redirect(href(lang, "/shop"));
  const [products, content] = await Promise.all([getProducts(), getContent("home")]);
  const p = typeof searchParams.p === "string" ? searchParams.p : undefined;
  return (
    <main>
      <MenuSection products={products} initial={p} lang={lang} heading="h1" copy={content["home.bestsellers"]?.data} />
    </main>
  );
}

/* ---------- Product ---------- */
// A product opens on the shop page, in the same sheet as tapping its plate.
export async function ProductView({ lang, slug }: { lang: Lang; slug: string }): Promise<never> {
  const products = await getProducts();
  if (!products.some((p) => p.slug === slug)) notFound();
  redirect(`${href(lang, "/shop")}?p=${encodeURIComponent(slug)}`);
}

/* ---------- Bundles ---------- */
export async function BundlesView({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const bundles = await getBundles();
  return (
    <main>
      <PageTop eyebrow={t.bundles.eyebrow} title={t.bundles.title} text={t.bundles.text} />
      <div className="mx-auto grid max-w-[1200px] gap-6 px-4 pt-10 md:px-6">
        {bundles.length ? (
          bundles.map((b) => <BundleCard key={b.id} bundle={b} lang={lang} headingLevel="h2" />)
        ) : (
          <EmptyOrbit text={t.bundles.none} />
        )}
      </div>
    </main>
  );
}

export async function BundleView({ lang, slug }: { lang: Lang; slug: string }) {
  const t = dict[lang];
  const bundles = await getBundles();
  const b = bundles.find((x) => x.slug === slug);
  if (!b) notFound();
  return (
    <main>
      <PageTop eyebrow={t.bundles.eyebrow} title={loc(b, "name", lang)} />
      <div className="mx-auto max-w-[1200px] px-4 pt-10 md:px-6">
        <BundleCard bundle={b} lang={lang} headingLevel="h2" />
      </div>
    </main>
  );
}

/* ---------- About ---------- */
export async function AboutView({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const page = await getPage("about");
  const body = page?.is_published ? loc(page, "body", lang) : "";
  return (
    <main>
      <PageTop eyebrow={t.about.eyebrow} title={page ? loc(page, "title", lang) : t.about.title} />
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pt-12 md:grid-cols-[1.2fr_1fr] md:px-6">
        <div className="reveal grid gap-5 text-lg leading-relaxed text-cocoa/90">
          <RichText text={body} />
          <Link href={href(lang, "/shop")} className="justify-self-start rounded-full bg-plum px-6 py-3 font-medium text-blush hover:bg-plum-hover">
            {t.nav.shop}
          </Link>
        </div>
        <div className="reveal dot-grid-dark relative grid aspect-square place-items-center overflow-hidden rounded-[36px] bg-plum text-blush" aria-hidden="true">
          <span className="sway mark mark-full size-2/5" />
          {["#3a2420", "#f5ead8", "#8a9a62", "#d9607a", "#c9955f"].map((c, i) => (
            <span
              key={c}
              className="float absolute rounded-full shadow-[inset_-6px_-8px_0_rgb(0_0_0/.14)]"
              style={{
                ["--fd" as string]: `${-i * 1.3}s`,
                background: c,
                width: [70, 90, 44, 30, 52][i],
                height: [70, 90, 44, 30, 52][i],
                top: ["12%", "64%", "18%", "76%", "40%"][i],
                left: ["10%", "70%", "76%", "18%", "84%"][i],
              }}
            />
          ))}
        </div>
      </div>
    </main>
  );
}

/* ---------- Contact + FAQ ---------- */
/** "https://www.instagram.com/reetadeserts/" → "@reetadeserts"; profile.php links fall back to "Reeta". */
function handle(url: string) {
  try {
    const u = new URL(url);
    const first = u.pathname.split("/").filter(Boolean)[0];
    if (!first || first.includes(".")) return "Reeta";
    return `@${first.replace(/^@/, "")}`;
  } catch {
    return "Reeta";
  }
}

export async function ContactView({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const [settings, faqs] = await Promise.all([getSettings(), getFaqs()]);
  const channels = [
    settings.whatsapp_number && { label: t.contact.whatsapp, value: settings.whatsapp_number, url: waLink(settings.whatsapp_number), color: "#8a9a62" },
    settings.instagram_url && { label: t.contact.instagram, value: "", url: settings.instagram_url, color: "#d9607a" },
    settings.tiktok_url && { label: t.contact.tiktok, value: handle(settings.tiktok_url), url: settings.tiktok_url, color: "#3a2420" },
    settings.facebook_url && { label: t.contact.facebook, value: handle(settings.facebook_url), url: settings.facebook_url, color: "#55424a" },
  ].filter(Boolean) as { label: string; value: string; url: string; color: string }[];

  return (
    <main>
      <PageTop eyebrow={t.contact.eyebrow} title={t.contact.title} text={channels.length ? t.contact.text : undefined} />
      <div className="mx-auto grid max-w-[1200px] gap-14 px-4 pt-10 md:px-6">
        {channels.length ? (
          <div className="reveal-group grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {channels.map((c) => (
              <a
                key={c.label}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="lift group grid gap-3 rounded-[28px] bg-cream p-6 transition-colors hover:bg-blush"
              >
                <span className="size-11 rounded-full shadow-[inset_-4px_-5px_0_rgb(0_0_0/.13)]" style={{ background: c.color }} aria-hidden="true" />
                <span className="font-display text-2xl font-semibold text-plum">{c.label}</span>
                {c.value && (
                  <span className="max-w-full justify-self-start truncate text-cocoa/75" dir="ltr">
                    {c.value}
                  </span>
                )}
              </a>
            ))}
          </div>
        ) : (
          <p className="rounded-[28px] border-2 border-dashed border-plum/20 px-6 py-10 text-center text-lg text-plum">{t.contact.soon}</p>
        )}

        <div className="reveal mx-auto w-full max-w-3xl">
          <ContactForm lang={lang} />
        </div>

        {faqs.length > 0 && (
          <section aria-labelledby="h-faq" className="mx-auto w-full max-w-3xl">
            <SectionHead id="h-faq" title={t.contact.faq} />
            <div className="reveal-group grid gap-3">
              {faqs.map((f) => (
                <details key={f.id} className="group rounded-[24px] bg-cream/70 px-5 py-4 open:bg-cream">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium text-plum [&::-webkit-details-marker]:hidden">
                    {loc(f, "question", lang)}
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/70 text-lg transition-transform group-open:rotate-45" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-cocoa/85">{loc(f, "answer", lang)}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

/* ---------- Policies ---------- */
export async function PolicyView({ lang, slug }: { lang: Lang; slug: string }) {
  const page = await getPage(slug);
  if (!page || !page.is_published || slug === "about") notFound();
  const body = loc(page, "body", lang);
  return (
    <main>
      <PageTop eyebrow={lang === "ar" ? "ريتا" : "Reeta"} title={loc(page, "title", lang)} />
      <article className="mx-auto max-w-3xl px-4 pt-10 text-lg leading-relaxed text-cocoa/90 md:px-6">
        <RichText text={body} />
      </article>
    </main>
  );
}

/* ---------- 404 ---------- */
export function NotFoundView({ lang }: { lang: Lang }) {
  const t = dict[lang];
  return (
    <main className="dot-grid grid min-h-[70vh] place-items-center bg-blush px-4 py-20 text-center">
      <div className="grid justify-items-center gap-5">
        <div className="relative h-28 w-56" aria-hidden="true">
          <span className="absolute bottom-0 left-4 size-20 rounded-full bg-cocoa shadow-[inset_-8px_-10px_0_rgb(0_0_0/.14)]" />
          <span className="absolute right-2 bottom-0 size-8 rounded-full bg-cream shadow-[inset_-3px_-4px_0_rgb(0_0_0/.13)]" />
          <span className="absolute right-14 bottom-0 h-1 w-20 rounded-full bg-plum/15" />
        </div>
        <h1 className="text-[36px] leading-tight font-semibold md:text-[48px]">{t.notFound.title}</h1>
        <p className="text-lg text-cocoa/80">{t.notFound.text}</p>
        <Link href={href(lang, "/shop")} className="rounded-full bg-plum px-6 py-3 font-medium text-blush hover:bg-plum-hover">
          {t.notFound.cta}
        </Link>
      </div>
    </main>
  );
}
