import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/guard";
import { PageHeader, Section, StatusChip } from "@/components/admin/ui";
import { DeleteForm } from "@/components/admin/delete-form";
import { ImageManager } from "@/components/admin/image-manager";
import { addProductImages, deleteProduct, deleteProductImage, updateProductImages } from "../actions";
import { DetailsForm } from "./details-form";
import { OptionsEditor } from "./options-editor";
import { VariantsTable } from "./variants-table";
import { ValuePhoto } from "./value-photo";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireAdmin();

  const [{ data: product }, { data: options }, { data: variants }, { data: images }] = await Promise.all([
    supabase.from("products").select("id, slug, name_en, name_ar, short_en, short_ar, description_en, description_ar, status, sort").eq("id", id).maybeSingle(),
    supabase
      .from("product_options")
      .select("id, position, name_en, name_ar, product_option_values(id, label_en, label_ar, image_path, color, sort)")
      .eq("product_id", id)
      .order("position"),
    supabase
      .from("variants")
      .select("id, value1_id, value2_id, value3_id, price, cost, is_active, sku, sort")
      .eq("product_id", id)
      .is("option_value_id", null)
      .order("sort"),
    supabase.from("product_images").select("id, path, alt_en, alt_ar").eq("product_id", id).order("sort"),
  ]);
  if (!product) notFound();

  const opts = (options ?? []).map((o) => ({
    id: o.id,
    position: o.position,
    name_en: o.name_en,
    name_ar: o.name_ar,
    values: [...o.product_option_values].sort((a, b) => a.sort - b.sort || a.label_en.localeCompare(b.label_en)),
  }));
  const label = new Map(opts.flatMap((o) => o.values.map((v) => [v.id, v.label_en] as const)));
  const rows = (variants ?? []).map((v) => ({
    id: v.id,
    labels: [v.value1_id, v.value2_id, v.value3_id].filter((x): x is string => Boolean(x)).map((x) => label.get(x) ?? "?"),
    price: v.price,
    cost: v.cost,
    is_active: v.is_active,
    sku: v.sku,
  }));

  const on = rows.filter((r) => r.is_active);
  const checklist = [
    { done: on.length > 0 && on.every((r) => r.price !== null), text: "Every variant that's on has a price" },
    { done: (images?.length ?? 0) > 0, text: "At least one photo" },
    { done: product.status === "active", text: "Status is Active" },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Products"
        title={product.name_en}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusChip status={product.status} />
            <span dir="rtl">{product.name_ar}</span>
          </span>
        }
        actions={
          <Link href="/admin/products" className="btn btn-ghost">
            All products
          </Link>
        }
      />

      {sp.created && (
        <p className="mb-5 rounded-xl bg-sage/15 px-4 py-2.5 text-sm font-medium text-[#4d5a33]">
          Product created as a draft. Add options (like Flavor or Pack), set prices, add photos, then make it Active.
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
        <div className="grid min-w-0 gap-5">
          <Section title="Options" description="Ways a shopper chooses, like Flavor or Pack. Up to 3. Every combination becomes a variant.">
            <OptionsEditor productId={product.id} options={opts.map(({ id, name_en, name_ar, values }) => ({ id, name_en, name_ar, values: values.map(({ id, label_en, label_ar, color }) => ({ id, label_en, label_ar, color })) }))} />
          </Section>

          <Section title="Variants and prices" description="Switch off anything you don't sell. Cost is only for your reports.">
            <VariantsTable productId={product.id} rows={rows} optionNames={opts.map((o) => o.name_en)} />
          </Section>

          {opts.length > 0 && (
            <Section title="Photos per option" description="Optional. The store shows the photo of the chosen value (for example, each flavor's plate).">
              <div className="grid gap-5">
                {opts.map((o) => (
                  <div key={o.id} className="grid gap-2">
                    <h3 className="label">{o.name_en}</h3>
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                      {o.values.map((v) => (
                        <ValuePhoto key={v.id} productId={product.id} valueId={v.id} label={v.label_en} path={v.image_path} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section title="Photos" description="The first photo is the main one on the store. Square photos look best.">
            <ImageManager
              folder={`products/${product.id}`}
              images={images ?? []}
              onAdd={addProductImages.bind(null, product.id)}
              onUpdate={updateProductImages.bind(null, product.id)}
              onDelete={deleteProductImage.bind(null, product.id)}
            />
          </Section>

          <DetailsForm product={product} />
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-8">
          <Section title="Ready to sell?">
            <ul className="grid gap-2 text-sm">
              {checklist.map((c) => (
                <li key={c.text} className="flex items-center gap-2">
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${c.done ? "bg-sage text-white" : "border-[1.5px] border-plum/30 text-transparent"}`}
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <span className={c.done ? "text-cocoa" : "text-muted"}>{c.text}</span>
                  <span className="sr-only">{c.done ? "done" : "not done"}</span>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Delete">
            <p className="mb-3 text-sm text-muted">Products with orders can&apos;t be deleted. Archive them instead.</p>
            <DeleteForm action={deleteProduct} id={product.id} label="Delete product" question={`Delete ${product.name_en} and its photos?`} />
          </Section>
        </aside>
      </div>
    </>
  );
}
