import "server-only";
import type { getAdmin } from "@/lib/admin/guard";
import type { VariantOption } from "./bundle-form";

type Supa = NonNullable<Awaited<ReturnType<typeof getAdmin>>>["supabase"];

/** Every sellable variant (e.g. "Almond · Milk Choco · 3 pouches"), for bundles and manual orders. */
export async function loadVariantOptions(supabase: Supa): Promise<VariantOption[]> {
  const [{ data: variants }, { data: values }] = await Promise.all([
    supabase
      .from("variants")
      .select("id, is_active, sort, price, cost, value1_id, value2_id, value3_id, products!inner(name_en, status, sort, color)")
      .is("option_value_id", null)
      .neq("products.status", "archived"),
    supabase.from("product_option_values").select("id, label_en"),
  ]);
  const label = new Map((values ?? []).map((v) => [v.id, v.label_en]));
  return (variants ?? [])
    .filter((v) => v.is_active)
    .sort((a, b) => (a.products?.sort ?? 0) - (b.products?.sort ?? 0) || a.sort - b.sort)
    .map((v) => {
      const parts = [v.value1_id, v.value2_id, v.value3_id].filter((x): x is string => Boolean(x)).map((x) => label.get(x) ?? "");
      return {
        id: v.id,
        label: [v.products?.name_en, ...parts].join(" · "),
        price: v.price,
        cost: v.cost,
        color: v.products?.color ?? null,
        active: v.products?.status === "active",
      };
    });
}
