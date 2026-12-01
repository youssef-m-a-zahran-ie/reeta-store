"use client";

import { ActionForm, FieldError, SubmitButton } from "@/components/admin/form-bits";
import { Section } from "@/components/admin/ui";
import { saveDetails } from "../actions";

type P = {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  short_en: string | null;
  short_ar: string | null;
  description_en: string | null;
  description_ar: string | null;
  status: string;
  sort: number;
};

const STATUSES = [
  { value: "draft", label: "Draft", hint: "Hidden from the store" },
  { value: "active", label: "Active", hint: "Live on the store" },
  { value: "archived", label: "Archived", hint: "Kept for reports" },
];

export function DetailsForm({ product }: { product: P }) {
  return (
    <Section title="Details">
      <ActionForm action={saveDetails} className="grid gap-4">
        {(state) => (
          <>
            <input type="hidden" name="id" value={product.id} />
            <fieldset className="grid gap-2">
              <legend className="label mb-2">Status</legend>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((s) => (
                  <label key={s.value} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 has-checked:border-plum has-checked:bg-blush/40">
                    <input type="radio" name="status" value={s.value} defaultChecked={product.status === s.value} className="accent-plum" />
                    <span className="grid">
                      <span className="text-sm font-semibold">{s.label}</span>
                      <span className="hint">{s.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
              <FieldError state={state} name="status" />
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field">
                <span className="label">Name (English)</span>
                <input className="input" name="name_en" defaultValue={product.name_en} required />
                <FieldError state={state} name="name_en" />
              </label>
              <label className="field">
                <span className="label">Name (Arabic)</span>
                <input className="input" name="name_ar" defaultValue={product.name_ar} required dir="rtl" />
                <FieldError state={state} name="name_ar" />
              </label>
              <label className="field">
                <span className="label">One line (English)</span>
                <input className="input" name="short_en" defaultValue={product.short_en ?? ""} placeholder="Shown under the name" />
              </label>
              <label className="field">
                <span className="label">One line (Arabic)</span>
                <input className="input" name="short_ar" defaultValue={product.short_ar ?? ""} dir="rtl" />
              </label>
              <label className="field">
                <span className="label">Description (English)</span>
                <textarea className="input" name="description_en" defaultValue={product.description_en ?? ""} placeholder="Weight, ingredients, how to store…" />
              </label>
              <label className="field">
                <span className="label">Description (Arabic)</span>
                <textarea className="input" name="description_ar" defaultValue={product.description_ar ?? ""} dir="rtl" />
              </label>
              <label className="field">
                <span className="label">URL name</span>
                <input className="input" name="slug" defaultValue={product.slug} />
                <span className="hint">reeta-eg.com/products/{product.slug}</span>
                <FieldError state={state} name="slug" />
              </label>
              <label className="field">
                <span className="label">Order on the store</span>
                <input className="input" name="sort" type="number" defaultValue={product.sort} />
                <span className="hint">Lower numbers come first.</span>
              </label>
            </div>
            <div>
              <SubmitButton>Save details</SubmitButton>
            </div>
          </>
        )}
      </ActionForm>
    </Section>
  );
}
