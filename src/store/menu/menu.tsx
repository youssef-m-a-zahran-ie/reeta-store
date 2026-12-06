"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "../cart";
import { track } from "../analytics";
import { dict, href, loc, money, number, type Lang } from "../i18n";
import type { ShopProduct, ShopVariant } from "../data";
import { mediaUrl } from "@/lib/supabase/env";
import { isNutKind, NutArt } from "./nut-art";
import { cutoutForPath } from "./cutouts";

type Sel = Record<string, string>;

/** Which image a choice shows: the variant's own photo, else the chosen values' photo, else the product's. */
function pathFor(p: ShopProduct, v: ShopVariant | null, sel: Sel): string | null {
  if (v?.image) return v.image;
  for (const o of p.options) {
    const val = o.values.find((x) => x.id === sel[o.id]);
    if (val?.image) return val.image;
  }
  return p.images[0]?.path ?? null;
}
const variantFor = (p: ShopProduct, sel: Sel) =>
  p.variants.find((v) => p.options.every((o) => v.values.includes(sel[o.id]))) ?? null;
const selOf = (p: ShopProduct, v: ShopVariant | undefined): Sel =>
  Object.fromEntries(p.options.map((o) => [o.id, o.values.find((x) => v?.values.includes(x.id))?.id ?? ""]));
const labelsOf = (p: ShopProduct, v: ShopVariant, l: Lang) =>
  p.options.map((o) => o.values.find((x) => v.values.includes(x.id))).filter(Boolean).map((x) => loc(x!, "label", l)).join(" · ");

/**
 * The whole shop on one page: one plate per product. Tapping a plate opens a bottom sheet (phones)
 * or fills the side panel (laptop) with the product's options (e.g. Flavor, Pack), then Add.
 */
export function Menu({ products: all, lang, initial }: { products: ShopProduct[]; lang: Lang; initial?: string }) {
  const t = dict[lang].menu;
  const cart = useCart();
  const products = useMemo(() => all.filter((p) => p.variants.length), [all]);

  // /shop?p=<slug> opens that product right away.
  const first = initial ? products.find((p) => p.slug === initial) : undefined;
  const [openId, setOpenId] = useState<string | null>(first?.id ?? null);
  const [sel, setSel] = useState<Sel>(() => (first ? selOf(first, first.variants[0]) : {}));
  const [qty, setQty] = useState(1);
  const [flash, setFlash] = useState<string | null>(null);
  const [wide, setWide] = useState(false);

  const product = products.find((p) => p.id === openId) ?? null;
  const variant = product ? variantFor(product, sel) : null;
  const fromPrice = (p: ShopProduct) => Math.min(...p.variants.map((v) => v.price));
  const canAdd = variant !== null;

  /* ---------- open / close ---------- */
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const lastPlate = useRef<HTMLButtonElement | null>(null);
  const sheetOpen = !wide && product !== null;

  /** A plate opens on its first variant (e.g. Original · 1 pouch): one tap to add. */
  function preselect(p: ShopProduct) {
    setSel(selOf(p, p.variants[0]));
    setQty(1);
  }

  function open(p: ShopProduct, from: HTMLButtonElement | null) {
    lastPlate.current = from;
    if (p.id !== openId) preselect(p);
    setOpenId(p.id);
    track("view_item", { items: [{ id: p.id, name: p.name_en, price: fromPrice(p), qty: 1 }] });
    if (wide) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /** Picking a value keeps the other choices when that combination exists, else jumps to the first one that does. */
  function pick(p: ShopProduct, optionId: string, valueId: string) {
    const next = { ...sel, [optionId]: valueId };
    if (variantFor(p, next)) return setSel(next);
    const v = p.variants.find((x) => x.values.includes(valueId));
    if (v) setSel(selOf(p, v));
  }


  const close = useCallback(() => {
    setOpenId(null);
    lastPlate.current?.focus({ preventScroll: true });
  }, []);

  // While the sheet is up: lock the page, Escape closes, focus moves into the sheet.
  useEffect(() => {
    if (!sheetOpen) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const f = window.setTimeout(() => titleRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(f);
    };
  }, [sheetOpen, close]);

  // Swipe the sheet down to close it.
  const drag = useRef<{ y: number; dy: number } | null>(null);
  function onDragStart(e: React.PointerEvent) {
    if (wide) return;
    drag.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    panelRef.current?.setAttribute("data-dragging", "");
  }
  function onDragMove(e: React.PointerEvent) {
    if (!drag.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    panelRef.current?.style.setProperty("--drag", `${drag.current.dy}px`);
  }
  function onDragEnd() {
    if (!drag.current) return;
    const { dy } = drag.current;
    drag.current = null;
    panelRef.current?.removeAttribute("data-dragging");
    panelRef.current?.style.removeProperty("--drag");
    if (dy > 90) close();
  }

  /* ---------- add ---------- */
  const addBtn = useRef<HTMLButtonElement>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function onAdd() {
    if (!product || !variant) return;
    const path = pathFor(product, variant, sel);
    cart.add(
      {
        key: `v:${variant.id}`,
        kind: "variant",
        id: variant.id,
        slug: product.slug,
        name_en: product.name_en,
        name_ar: product.name_ar,
        label_en: labelsOf(product, variant, "en"),
        label_ar: labelsOf(product, variant, "ar"),
        price: variant.price,
        color: product.color ?? "#5b4659",
        image: cutoutForPath(path) ?? mediaUrl(path) ?? null,
      },
      qty,
      addBtn.current,
    );
    const msg = `${t.added} · ${money(variant.price * qty, lang)}`;
    setFlash(msg);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 2600);
    if (wide) preselect(product);
    else close();
  }
  useEffect(() => () => void (flashTimer.current && clearTimeout(flashTimer.current)), []);

  // Items of each product already in the cart, for the badge on its plate.
  const inCart = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of cart.items) if (i.kind === "variant") m.set(i.slug, (m.get(i.slug) ?? 0) + i.qty);
    return m;
  }, [cart.items]);

  const missing = product?.options.find((o) => !sel[o.id]);
  const cta = missing ? t.choose(loc(missing, "name", lang)) : variant ? t.add(money(variant.price * qty, lang)) : t.soldOut;

  if (!products.length) return null;
  const headPath = product ? pathFor(product, variant, sel) : null;
  const headCut = cutoutForPath(headPath);

  return (
    <>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:gap-10">
        {/* ---------- The plates ---------- */}
        <div className="plate-grid reveal-group grid grid-cols-2 gap-3 sm:gap-4">
          {products.map((p) => {
            const path = p.images[0]?.path ?? pathFor(p, p.variants[0], selOf(p, p.variants[0]));
            const cut = cutoutForPath(path);
            const n = inCart.get(p.slug) ?? 0;
            return (
              <button
                key={p.id}
                type="button"
                className="plate-card"
                aria-pressed={openId === p.id}
                aria-haspopup={wide ? undefined : "dialog"}
                onClick={(e) => open(p, e.currentTarget)}
              >
                {n > 0 && (
                  <span className="plate-badge num" aria-label={t.inCart(n)}>
                    {number(n, lang)}
                  </span>
                )}
                <span className="plate" data-plate={p.slug}>
                  {cut ? <PlateStage src={cut} /> : <PlatePhoto src={mediaUrl(path)} slug={p.slug} />}
                </span>
                <span className="eyebrow text-cocoa">{loc(p, "name", lang)}</span>
                <span className="text-[14px] text-cocoa/70 tabular-nums">{t.from(money(fromPrice(p), lang))}</span>
              </button>
            );
          })}
        </div>

        {/* ---------- Sheet (phones) / panel (laptop) ---------- */}
        <div className="menu-scrim" data-open={sheetOpen ? "" : undefined} onClick={close} aria-hidden="true" />
        <div
          ref={panelRef}
          className="menu-panel md:sticky md:top-24 md:rounded-[30px] md:bg-cream/70 md:p-2"
          data-open={sheetOpen ? "" : undefined}
          role={wide ? "region" : "dialog"}
          aria-modal={wide ? undefined : true}
          aria-labelledby="menu-panel-title"
          aria-hidden={!wide && !sheetOpen ? true : undefined}
          inert={!wide && !sheetOpen ? true : undefined}
        >
          {/* Handle: drag down to close */}
          <div
            className="menu-handle grid cursor-grab touch-none place-items-center pt-3 pb-2"
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
          >
            <span className="h-1.5 w-11 rounded-full bg-cocoa/15" />
          </div>

          {product ? (
            <>
              <div className="overflow-y-auto overscroll-contain px-5 pb-4 md:px-5 md:pt-4">
                {/* Head: the plate changes with the choice */}
                <div className="flex items-center gap-4 md:grid md:justify-items-center md:gap-2 md:text-center">
                  <div className="relative grid size-[124px] flex-none place-items-center md:size-[200px]">
                    {headCut ? (
                      <PlateStage src={headCut} count={packCount(product, sel)} fadeKey={headCut} />
                    ) : (
                      <PlatePhoto key={headPath ?? ""} src={mediaUrl(headPath)} slug={product.slug} fade />
                    )}
                  </div>
                  <div className="grid min-w-0 flex-1 gap-1">
                    <h3 id="menu-panel-title" ref={titleRef} tabIndex={-1} className="text-[30px] leading-tight font-semibold outline-none md:text-[34px]">
                      {loc(product, "name", lang)}
                    </h3>
                    <p className="min-h-[1.4em] text-[14px] text-cocoa/70">{variant ? labelsOf(product, variant, lang) : loc(product, "short", lang)}</p>
                  </div>
                  <button type="button" onClick={close} className="menu-close grid size-11 flex-none place-items-center self-start rounded-full bg-cream text-cocoa" aria-label={t.close}>
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>

                {/* One group per option (Flavor, Pack, …). The last one shows prices. */}
                {product.options.map((o, oi) => {
                  const last = oi === product.options.length - 1;
                  const swatches = o.values.some((v) => v.color);
                  const pictures = swatches || o.values.some((v) => v.image);
                  const name = loc(o, "name", lang);
                  return (
                    <fieldset key={o.id} className="mt-5 grid gap-2.5">
                      <legend className="eyebrow mb-2.5">{name}</legend>
                      <div className={`grid gap-2 ${pictures ? "grid-cols-2" : "grid-cols-3"}`} role="radiogroup" aria-label={name}>
                        {o.values.map((val) => {
                          const exists = product.variants.some((v) => v.values.includes(val.id));
                          const price = last ? variantFor(product, { ...sel, [o.id]: val.id })?.price : undefined;
                          return (
                            <button
                              key={val.id}
                              type="button"
                              role="radio"
                              aria-checked={sel[o.id] === val.id}
                              disabled={!exists}
                              className={pictures ? "choice" : "choice choice-size"}
                              onClick={() => pick(product, o.id, val.id)}
                            >
                              {pictures &&
                                (swatches ? (
                                  <span className="choice-ball" style={{ "--ball": val.color ?? "transparent" } as React.CSSProperties} aria-hidden="true" />
                                ) : val.image ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={cutoutForPath(val.image) ?? mediaUrl(val.image)!} alt="" className="choice-thumb" width={28} height={28} loading="lazy" />
                                ) : (
                                  <span className="choice-dot" style={{ background: "transparent", boxShadow: "inset 0 0 0 1.5px currentColor" }} aria-hidden="true" />
                                ))}
                              <span className={pictures ? "truncate" : "text-[16px] font-semibold"}>{loc(val, "label", lang)}</span>
                              {!pictures && price !== undefined && <span className="text-[13px] tabular-nums opacity-75">{money(price, lang)}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
                {product.description_en || product.description_ar ? (
                  <p className="mt-5 text-[14px] leading-relaxed whitespace-pre-line text-cocoa/75">{loc(product, "description", lang)}</p>
                ) : null}
              </div>

              {/* Footer: how many + add */}
              <div className="flex items-end gap-2.5 border-t border-line bg-page px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] md:rounded-b-[24px] md:border-0 md:bg-transparent md:pb-4">
                <div className="grid flex-none gap-1.5">
                <span className="eyebrow px-1">{t.qty}</span>
                <div className="flex h-[52px] items-center rounded-full border-[1.5px] border-cocoa/15 bg-[#fffaf2]" role="group" aria-label={t.qty}>
                  <button type="button" className="grid h-full w-11 place-items-center rounded-full text-xl text-cocoa disabled:opacity-30" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label={t.less}>
                    −
                  </button>
                  <span className="num w-6 text-center text-[17px] font-semibold" aria-live="polite">
                    {number(qty, lang)}
                  </span>
                  <button type="button" className="grid h-full w-11 place-items-center rounded-full text-xl text-cocoa disabled:opacity-30" onClick={() => setQty((q) => Math.min(20, q + 1))} disabled={qty >= 20} aria-label={t.more}>
                    +
                  </button>
                </div>
                </div>
                <button
                  ref={addBtn}
                  type="button"
                  onClick={onAdd}
                  aria-disabled={!canAdd}
                  className={`h-[52px] min-w-0 flex-1 truncate rounded-full px-4 text-[15px] font-semibold tabular-nums transition-colors ${
                    canAdd ? "lift bg-plum text-blush hover:bg-plum-hover" : "cursor-default bg-cocoa/10 text-cocoa/70"
                  }`}
                >
                  {cta}
                </button>
              </div>
            </>
          ) : (
            <div className="hidden justify-items-center gap-4 px-6 py-14 text-center md:grid">
              <div className="flex -space-x-3" aria-hidden="true">
                {products.filter((p) => isNutKind(p.slug)).map((p, i) => (
                  <span key={p.id} className="float block size-14" style={{ "--fd": `${-i * 0.8}s` } as React.CSSProperties}>
                    {isNutKind(p.slug) && <NutArt kind={p.slug} className="size-full" />}
                  </span>
                ))}
              </div>
              <p id="menu-panel-title" className="font-display text-[24px] font-semibold text-plum">
                {t.pick}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ---------- Cart pill (phones) ---------- */}
      <div className="cart-pill" data-show={cart.count > 0 && !sheetOpen ? "" : undefined} aria-hidden={cart.count === 0 || sheetOpen}>
        <button type="button" className="min-w-0 flex-1 truncate text-start text-[15px] font-medium tabular-nums" onClick={() => cart.setOpen(true)} tabIndex={cart.count && !sheetOpen ? 0 : -1}>
          <span aria-live="polite">{flash ?? `${t.pouches(cart.count)} · ${money(cart.subtotal, lang)}`}</span>
        </button>
        <Link href={href(lang, "/checkout")} className="flex-none rounded-full bg-cream px-5 py-3 text-[15px] font-semibold text-cocoa" tabIndex={cart.count && !sheetOpen ? 0 : -1}>
          {dict[lang].cart.checkout}
        </Link>
      </div>
    </>
  );
}

/** Where each bowl sits for a pack of 1, 3 or 6: x/y in % of a bowl's own size, s = scale, back = drawn first. */
const PACK_LAYOUT: Record<1 | 3 | 6, { x: number; y: number; s: number }[]> = {
  1: [{ x: 0, y: 0, s: 1 }],
  3: [
    { x: -24, y: -10, s: 0.6 },
    { x: 24, y: -10, s: 0.6 },
    { x: 0, y: 7, s: 0.82 },
  ],
  6: [
    { x: -25, y: -27, s: 0.44 },
    { x: 0, y: -27, s: 0.44 },
    { x: 25, y: -27, s: 0.44 },
    { x: -25, y: 11, s: 0.48 },
    { x: 0, y: 11, s: 0.48 },
    { x: 25, y: 11, s: 0.48 },
  ],
};
/** "3 pouches" -> 3. Any option value that reads like "<n> pouch(es)" sets how many plates are drawn. */
function packCount(p: ShopProduct, sel: Sel): 1 | 3 | 6 {
  for (const o of p.options) {
    const label = o.values.find((x) => x.id === sel[o.id])?.label_en ?? "";
    const m = /^(\d+)\s*pouch/i.exec(label);
    if (m) return Number(m[1]) >= 6 ? 6 : Number(m[1]) >= 3 ? 3 : 1;
  }
  return 1;
}

/**
 * A cut-out plate on its own backdrop. The backdrop stays put; the pack size decides how many bowls
 * stand on it: one, a front bowl with two smaller ones behind it, or two rows of three.
 */
function PlateStage({ src, count = 1, fadeKey }: { src: string; count?: 1 | 3 | 6; fadeKey?: string }) {
  return (
    <span className="plate-stage" aria-hidden="true">
      <span className="plate-back" />
      {PACK_LAYOUT[count].map((b, i) => (
        <span
          key={`${count}-${i}`}
          className="plate-bowl"
          style={{ "--x": `${b.x}%`, "--y": `${b.y}%`, "--s": b.s, "--d": `${i * 45}ms` } as React.CSSProperties}
        >
          <span className="plate-shadow" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={fadeKey} src={src} alt="" width={800} height={800} decoding="async" draggable={false} className={`plate-cut ${fadeKey ? "fade-in" : ""}`} />
        </span>
      ))}
    </span>
  );
}

function PlatePhoto({ src, slug, fade = false }: { src: string | null | undefined; slug: string; fade?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" width={800} height={800} decoding="async" className={`plate-img ${fade ? "fade-in" : ""}`} draggable={false} />;
  return isNutKind(slug) ? <NutArt kind={slug} className={`plate-img is-piece ${fade ? "fade-in" : ""}`} /> : <span className="plate-disc" aria-hidden="true" />;
}
