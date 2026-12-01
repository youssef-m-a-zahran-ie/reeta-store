"use client";

import { ActionForm, FieldError, SubmitButton } from "@/components/admin/form-bits";
import { createProduct } from "../actions";

export function NewProductForm() {
  return (
    <ActionForm action={createProduct} className="grid max-w-2xl gap-4">
      {(state) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field">
              <span className="label">Name (English)</span>
              <input className="input" name="name_en" required placeholder="Almonds" />
              <FieldError state={state} name="name_en" />
            </label>
            <label className="field">
              <span className="label">Name (Arabic)</span>
              <input className="input" name="name_ar" required dir="rtl" placeholder="لوز" />
              <FieldError state={state} name="name_ar" />
            </label>
          </div>
          <div>
            <SubmitButton pending="Creating…">Create product</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}
