"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin, NotAdminError } from "@/lib/admin/guard";
import { int, optStr, str } from "@/lib/admin/form";
import { fail, friendlyDbError, ok, type ActionState } from "@/lib/admin/state";
import { slugify } from "@/lib/format";
import { MEDIA_BUCKET } from "@/lib/supabase/env";

type Supa = Awaited<ReturnType<typeof assertAdmin>>["supabase"];
type Slot = "value1_id" | "value2_id" | "value3_id";
const SLOTS: Slot[] = ["value1_id", "value2_id", "value3_id"];
const slotOf = (position: number) => SLOTS[position - 1];
const slotPatch = (slot: Slot, value: string | null) => ({ [slot]: value }) as Partial<Record<Slot, string | null>>;
const cleanColor = (c?: string | null) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null);
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function refresh(id?: string) {
  revalidatePath("/admin/products");
  if (id) revalidatePath(`/admin/products/${id}`);
  revalidatePath("/admin");
  revalidatePath("/", "layout");
}

async function guarded(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof NotAdminError) return fail(e.message);
    throw e;
  }
}

/** Reason a product can't be live, or null. */
async function activationProblem(supabase: Supa, productId: string) {
  const { count } = await supabase
    .from("variants")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId)
    .is("option_value_id", null)
    .eq("is_active", true)
    .not("price", "is", null);
  return count ? null : "no variant is switched on with a price";
}

/* ------------------------------------------------------------------ */
/* Product details                                                     */
/* ------------------------------------------------------------------ */

export async function createProduct(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    const name_en = str(fd, "name_en");
    const name_ar = str(fd, "name_ar");
    const errors: Record<string, string> = {};
    if (!name_en) errors.name_en = "Add the English name.";
    if (!name_ar) errors.name_ar = "Add the Arabic name.";
    if (Object.keys(errors).length) return fail("Check the highlighted fields.", errors);

    let slug = slugify(name_en) || "product";
    for (let n = 2; n < 50; n++) {
      const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("slug", slug);
      if (!count) break;
      slug = `${slugify(name_en) || "product"}-${n}`;
    }
    const { data: last } = await supabase.from("products").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await supabase
      .from("products")
      .insert({ name_en, name_ar, slug, status: "draft", stock_unit: "pieces", sort: (last?.sort ?? 0) + 1 })
      .select("id")
      .single();
    if (error || !data) return fail(friendlyDbError(error));
    // A product with no options sells as one variant.
    await supabase.from("variants").insert({ product_id: data.id, label_en: "Default", label_ar: "عادي", is_active: true, sort: 0 });
    refresh();
    redirect(`/admin/products/${data.id}?created=1`);
  });
}

export async function saveDetails(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    const id = str(fd, "id");
    const name_en = str(fd, "name_en");
    const name_ar = str(fd, "name_ar");
    const slug = str(fd, "slug") || slugify(name_en);
    const status = str(fd, "status");
    const errors: Record<string, string> = {};
    if (!name_en) errors.name_en = "Add the English name.";
    if (!name_ar) errors.name_ar = "Add the Arabic name.";
    if (!SLUG_RE.test(slug)) errors.slug = "Use lowercase letters, numbers and dashes.";
    if (!["draft", "active", "archived"].includes(status)) errors.status = "Pick a status.";
    if (Object.keys(errors).length) return fail("Check the highlighted fields.", errors);

    const row = {
      name_en,
      name_ar,
      slug,
      short_en: optStr(fd, "short_en"),
      short_ar: optStr(fd, "short_ar"),
      description_en: optStr(fd, "description_en"),
      description_ar: optStr(fd, "description_ar"),
      sort: int(fd, "sort"),
      status: status as "draft" | "active" | "archived",
    };
    if (row.status === "active") {
      const problem = await activationProblem(supabase, id);
      if (problem) {
        await supabase.from("products").update({ ...row, status: "draft" }).eq("id", id);
        refresh(id);
        return fail(`Saved as a draft: ${problem}. Set prices below, then make it active.`);
      }
    }
    const { error } = await supabase.from("products").update(row).eq("id", id);
    if (error) return fail(friendlyDbError(error));
    refresh(id);
    return ok(row.status === "active" ? "Saved. It's live on the store." : "Saved.");
  });
}

export async function deleteProduct(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    const id = str(fd, "id");
    const { count } = await supabase.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
    if (count) return fail("This product has orders, so it stays for your reports. Set it to Archived instead.");
    const { data: imgs } = await supabase.from("product_images").select("path").eq("product_id", id);
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return fail(error.code === "23503" ? "This product is inside a bundle. Remove it from the bundle first." : friendlyDbError(error));
    if (imgs?.length) await supabase.storage.from(MEDIA_BUCKET).remove(imgs.map((i) => i.path));
    refresh();
    redirect("/admin/products?deleted=1");
  });
}

/* ------------------------------------------------------------------ */
/* Options and variants                                                */
/* ------------------------------------------------------------------ */

export type OptionInput = {
  id?: string;
  name_en: string;
  name_ar: string;
  values: { id?: string; label_en: string; label_ar: string; color?: string | null }[];
};

/**
 * Saves the product's options (up to 3) and keeps one variant per combination of values.
 * Existing variants keep their prices: a new option gives them its first value, a removed option
 * folds them together, a removed value removes its variants.
 */
export async function saveOptions(productId: string, input: OptionInput[]): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();

    // --- validate ---
    const options = input
      .map((o) => ({
        ...o,
        name_en: o.name_en.trim(),
        name_ar: o.name_ar.trim(),
        values: o.values.map((v) => ({ ...v, label_en: v.label_en.trim(), label_ar: v.label_ar.trim() })).filter((v) => v.label_en || v.label_ar),
      }))
      .filter((o) => o.name_en || o.name_ar || o.values.length);
    if (options.length > 3) return fail("A product can have up to 3 options.");
    for (const o of options) {
      if (!o.name_en || !o.name_ar) return fail("Every option needs a name in English and Arabic.");
      if (!o.values.length) return fail(`Add at least one value to “${o.name_en}”.`);
      for (const v of o.values) if (!v.label_en || !v.label_ar) return fail(`Every value in “${o.name_en}” needs English and Arabic.`);
      const seen = new Set<string>();
      for (const v of o.values) {
        const k = v.label_en.toLowerCase();
        if (seen.has(k)) return fail(`“${v.label_en}” is in “${o.name_en}” twice.`);
        seen.add(k);
      }
    }

    // --- current state ---
    const [{ data: curOpts }, { data: curVars }] = await Promise.all([
      supabase.from("product_options").select("id, position, product_option_values(id)").eq("product_id", productId),
      supabase.from("variants").select("id, sort, value1_id, value2_id, value3_id").eq("product_id", productId).is("option_value_id", null).order("sort"),
    ]);
    const existing = curOpts ?? [];
    let variants = curVars ?? [];
    const keepIds = new Set(options.map((o) => o.id).filter(Boolean) as string[]);

    // --- removed options: fold variants that only differed by that option ---
    for (const o of existing.filter((o) => !keepIds.has(o.id))) {
      const slot = slotOf(o.position);
      const seen = new Map<string, string>();
      const drop: string[] = [];
      for (const v of variants) {
        const key = SLOTS.filter((s) => s !== slot).map((s) => v[s] ?? "").join("|");
        if (seen.has(key)) drop.push(v.id);
        else seen.set(key, v.id);
      }
      if (drop.length) await removeVariants(supabase, drop);
      const kept = variants.filter((v) => !drop.includes(v.id)).map((v) => v.id);
      if (kept.length) await supabase.from("variants").update(slotPatch(slot, null)).in("id", kept);
      const { error } = await supabase.from("product_options").delete().eq("id", o.id);
      if (error) return fail(friendlyDbError(error));
      variants = variants.filter((v) => !drop.includes(v.id)).map((v) => ({ ...v, [slot]: null }));
    }

    // --- save options and values ---
    const used = new Set(existing.filter((o) => keepIds.has(o.id)).map((o) => o.position));
    const saved: { position: number; valueIds: string[]; added: boolean }[] = [];
    for (const o of options) {
      let optionId = o.id;
      let position: number;
      let added = false;
      if (optionId && existing.some((e) => e.id === optionId)) {
        position = existing.find((e) => e.id === optionId)!.position;
        const { error } = await supabase.from("product_options").update({ name_en: o.name_en, name_ar: o.name_ar }).eq("id", optionId);
        if (error) return fail(friendlyDbError(error));
      } else {
        position = [1, 2, 3].find((p) => !used.has(p))!;
        used.add(position);
        const { data, error } = await supabase
          .from("product_options")
          .insert({ product_id: productId, position, name_en: o.name_en, name_ar: o.name_ar })
          .select("id")
          .single();
        if (error || !data) return fail(friendlyDbError(error));
        optionId = data.id;
        added = true;
      }

      // Values: remove the ones taken out (their variants go with them), then update/insert.
      const before = existing.find((e) => e.id === optionId)?.product_option_values.map((v) => v.id) ?? [];
      const keepVals = new Set(o.values.map((v) => v.id).filter(Boolean) as string[]);
      const gone = before.filter((id) => !keepVals.has(id));
      if (gone.length) {
        const slot = slotOf(position);
        const doomed = variants.filter((v) => gone.includes(v[slot] ?? "")).map((v) => v.id);
        if (doomed.length) await removeVariants(supabase, doomed);
        variants = variants.filter((v) => !doomed.includes(v.id));
        const { error } = await supabase.from("product_option_values").delete().in("id", gone);
        if (error) return fail(friendlyDbError(error));
      }
      const valueIds: string[] = [];
      // Two-step rename avoids unique (option_id, label_en) clashes when labels are swapped.
      for (const v of o.values.filter((v) => v.id && before.includes(v.id))) {
        await supabase.from("product_option_values").update({ label_en: `__${v.id}` }).eq("id", v.id!);
      }
      for (const [i, v] of o.values.entries()) {
        if (v.id && before.includes(v.id)) {
          const { error } = await supabase.from("product_option_values").update({ label_en: v.label_en, label_ar: v.label_ar, color: cleanColor(v.color), sort: i }).eq("id", v.id);
          if (error) return fail(friendlyDbError(error));
          valueIds.push(v.id);
        } else {
          const { data, error } = await supabase
            .from("product_option_values")
            .insert({ option_id: optionId!, label_en: v.label_en, label_ar: v.label_ar, color: cleanColor(v.color), sort: i })
            .select("id")
            .single();
          if (error || !data) return fail(friendlyDbError(error));
          valueIds.push(data.id);
        }
      }
      saved.push({ position, valueIds, added });
    }

    // --- new options: existing variants take the first value, so they keep their prices ---
    for (const s of saved.filter((s) => s.added)) {
      const slot = slotOf(s.position);
      const ids = variants.filter((v) => !v[slot]).map((v) => v.id);
      if (ids.length) await supabase.from("variants").update(slotPatch(slot, s.valueIds[0])).in("id", ids);
      variants = variants.map((v) => (v[slot] ? v : { ...v, [slot]: s.valueIds[0] }));
    }

    // --- one variant per combination ---
    const ordered = [...saved].sort((a, b) => a.position - b.position);
    let combos: Partial<Record<Slot, string>>[] = [{}];
    for (const s of ordered) combos = combos.flatMap((c) => s.valueIds.map((id) => ({ ...c, [slotOf(s.position)]: id })));
    const keyOf = (v: Partial<Record<Slot, string | null>>) => SLOTS.map((s) => v[s] ?? "").join("|");
    const byKey = new Map(variants.map((v) => [keyOf(v), v]));
    const wanted = new Set(combos.map(keyOf));

    const extra = variants.filter((v) => !wanted.has(keyOf(v))).map((v) => v.id);
    if (extra.length) await removeVariants(supabase, extra);

    const missing = combos.filter((c) => !byKey.has(keyOf(c)));
    if (missing.length) {
      const { error } = await supabase.from("variants").insert(
        missing.map((c) => ({ product_id: productId, value1_id: c.value1_id ?? null, value2_id: c.value2_id ?? null, value3_id: c.value3_id ?? null, is_active: true })),
      );
      if (error) return fail(friendlyDbError(error));
    }

    // Sort variants in option order.
    const { data: all } = await supabase.from("variants").select("id, value1_id, value2_id, value3_id").eq("product_id", productId).is("option_value_id", null);
    const order = new Map(combos.map((c, i) => [keyOf(c), i]));
    for (const v of all ?? []) {
      await supabase.from("variants").update({ sort: order.get(keyOf(v)) ?? 999 }).eq("id", v.id);
    }

    await keepLiveProductSellable(supabase, productId);
    refresh(productId);
    return ok(missing.length ? `Options saved. ${missing.length} new variant${missing.length === 1 ? "" : "s"}: give ${missing.length === 1 ? "it a price" : "them prices"} below.` : "Options saved.");
  });
}

/** Deletes variants; ones used in a bundle are switched off instead. */
async function removeVariants(supabase: Supa, ids: string[]) {
  for (const id of ids) {
    const { error } = await supabase.from("variants").delete().eq("id", id);
    if (error) await supabase.from("variants").update({ is_active: false }).eq("id", id);
  }
}

async function keepLiveProductSellable(supabase: Supa, productId: string) {
  const { data: p } = await supabase.from("products").select("status").eq("id", productId).single();
  if (p?.status === "active" && (await activationProblem(supabase, productId))) {
    await supabase.from("products").update({ status: "draft" }).eq("id", productId);
    return true;
  }
  return false;
}

export type VariantInput = { id: string; price: number | null; cost: number | null; is_active: boolean; sku: string | null };

export async function saveVariants(productId: string, rows: VariantInput[]): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    for (const r of rows) {
      if ((r.price !== null && (!Number.isFinite(r.price) || r.price < 0)) || (r.cost !== null && (!Number.isFinite(r.cost) || r.cost < 0))) {
        return fail("Prices and costs must be numbers, 0 or more.");
      }
    }
    for (const r of rows) {
      const { error } = await supabase
        .from("variants")
        .update({ price: r.price, cost: r.cost, is_active: r.is_active, sku: r.sku?.trim() || null })
        .eq("id", r.id)
        .eq("product_id", productId);
      if (error) return fail(friendlyDbError(error));
    }
    const drafted = await keepLiveProductSellable(supabase, productId);
    refresh(productId);
    return drafted ? fail("Saved, and moved to draft because no variant is on with a price.") : ok("Prices saved.");
  });
}

/** Photo for one option value (e.g. the Milk Choco plate). Pass null to remove it. */
export async function setValuePhoto(productId: string, valueId: string, path: string | null): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    if (path && !path.startsWith(`products/${productId}/`)) return fail("That photo isn't in this product's folder.");
    const { data: v } = await supabase
      .from("product_option_values")
      .select("id, image_path, product_options!inner(product_id)")
      .eq("id", valueId)
      .eq("product_options.product_id", productId)
      .maybeSingle();
    if (!v) return fail("That value is gone. Refresh the page.");
    const { error } = await supabase.from("product_option_values").update({ image_path: path }).eq("id", valueId);
    if (error) return fail(friendlyDbError(error));
    // Only delete files this product owns; shared menu photos stay.
    if (v.image_path && v.image_path !== path && v.image_path.startsWith(`products/${productId}/`)) {
      await supabase.storage.from(MEDIA_BUCKET).remove([v.image_path]);
    }
    refresh(productId);
    return ok(path ? "Photo saved." : "Photo removed.");
  });
}

/* ------------------------------------------------------------------ */
/* Product photos (for ImageManager)                                   */
/* ------------------------------------------------------------------ */

export async function addProductImages(productId: string, paths: string[]): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    const valid = paths.filter((p) => p.startsWith(`products/${productId}/`));
    if (!valid.length) return fail("Nothing to add.");
    const { data: last } = await supabase.from("product_images").select("sort").eq("product_id", productId).order("sort", { ascending: false }).limit(1).maybeSingle();
    const start = (last?.sort ?? -1) + 1;
    const { error } = await supabase.from("product_images").insert(valid.map((path, i) => ({ product_id: productId, path, sort: start + i })));
    if (error) return fail(friendlyDbError(error));
    refresh(productId);
    return ok(`${valid.length} photo${valid.length === 1 ? "" : "s"} added.`);
  });
}

export async function updateProductImages(productId: string, images: { id: string; alt_en: string; alt_ar: string }[]): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    for (const [i, img] of images.entries()) {
      const { error } = await supabase
        .from("product_images")
        .update({ sort: i, alt_en: img.alt_en || null, alt_ar: img.alt_ar || null })
        .eq("id", img.id)
        .eq("product_id", productId);
      if (error) return fail(friendlyDbError(error));
    }
    refresh(productId);
    return ok("Photos saved.");
  });
}

export async function deleteProductImage(productId: string, imageId: string): Promise<ActionState> {
  return guarded(async () => {
    const { supabase } = await assertAdmin();
    const { data: img } = await supabase.from("product_images").select("path").eq("id", imageId).eq("product_id", productId).single();
    if (!img) return fail("That photo is already gone.");
    const { error } = await supabase.from("product_images").delete().eq("id", imageId);
    if (error) return fail(friendlyDbError(error));
    if (img.path.startsWith(`products/${productId}/`)) await supabase.storage.from(MEDIA_BUCKET).remove([img.path]);
    refresh(productId);
    return ok("Photo removed.");
  });
}
