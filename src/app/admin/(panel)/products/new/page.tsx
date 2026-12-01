import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/guard";
import { PageHeader, Section } from "@/components/admin/ui";
import { NewProductForm } from "./new-product-form";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        eyebrow="Products"
        title="New product"
        description="Start with the name. Options, prices and photos come right after."
        actions={
          <Link href="/admin/products" className="btn btn-ghost">
            Cancel
          </Link>
        }
      />
      <Section>
        <NewProductForm />
      </Section>
    </>
  );
}
