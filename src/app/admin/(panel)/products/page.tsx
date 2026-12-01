import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/guard";
import { EmptyState, PageHeader, StatusChip } from "@/components/admin/ui";
import { egp } from "@/lib/format";
import { mediaUrl } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data: products } = await supabase
    .from("products")
    .select("id, name_en, name_ar, status, sort, product_images(path, sort), product_options(name_en, position), variants(price, is_active, option_value_id)")
    .order("sort")
    .order("name_en");

  return (
    <>
      <PageHeader
        eyebrow="Products"
        title="Products"
        description="Everything you sell. Each product has options (like Flavor and Pack) and a price for every combination."
        actions={
          <Link href="/admin/products/new" className="btn btn-primary">
            New product
          </Link>
        }
      />
      {sp.deleted && <p className="mb-4 rounded-xl bg-sage/15 px-4 py-2 text-sm font-medium text-[#4d5a33]">Product deleted.</p>}

      {!products?.length ? (
        <EmptyState
          title="No products yet"
          action={
            <Link href="/admin/products/new" className="btn btn-primary btn-sm">
              New product
            </Link>
          }
        >
          Add your first product to start.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-[22px] border border-line bg-white">
          <table className="w-full min-w-[640px] border-collapse text-[15px]">
            <thead>
              <tr className="bg-page text-sm">
                <th className="px-4 py-3 text-start font-medium text-plum">Product</th>
                <th className="px-4 py-3 text-start font-medium text-plum">Options</th>
                <th className="px-4 py-3 text-start font-medium text-plum">Price</th>
                <th className="px-4 py-3 text-start font-medium text-plum">Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const cover = [...(p.product_images ?? [])].sort((a, b) => a.sort - b.sort)[0];
                const vars = (p.variants ?? []).filter((v) => v.option_value_id === null && v.is_active);
                const priced = vars.map((v) => v.price).filter((x): x is number => x !== null);
                const missing = vars.length - priced.length;
                const min = Math.min(...priced);
                const max = Math.max(...priced);
                const opts = [...(p.product_options ?? [])].sort((a, b) => a.position - b.position).map((o) => o.name_en);
                return (
                  <tr key={p.id} className="border-t border-line hover:bg-page/60">
                    <td className="px-4 py-3">
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-blush">
                          {cover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={mediaUrl(cover.path)!} alt="" className="size-full object-cover" />
                          ) : (
                            <span className="mark mark-full size-6 text-plum/50" aria-hidden="true" />
                          )}
                        </span>
                        <span className="grid">
                          <span className="font-semibold text-plum hover:underline">{p.name_en}</span>
                          <span className="text-sm text-muted" dir="rtl">
                            {p.name_ar}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {opts.length ? opts.join(" · ") : <span className="text-muted">None</span>}
                      <span className="block text-xs text-muted">
                        {vars.length} variant{vars.length === 1 ? "" : "s"} on
                      </span>
                    </td>
                    <td className="num px-4 py-3 text-sm">
                      {missing ? (
                        <span className="font-semibold text-[#a33a52]">{missing} without price</span>
                      ) : !priced.length ? (
                        <span className="text-muted">No variants on</span>
                      ) : min === max ? (
                        egp(min)
                      ) : (
                        `${min}–${egp(max)}`
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={p.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
