"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MEDIA_BUCKET, mediaUrl } from "@/lib/supabase/env";
import { toWebp } from "@/components/admin/image-manager";
import type { ActionState } from "@/lib/admin/state";
import { setValuePhoto } from "../actions";

/** Photo for one option value. Tap or drop a file to add or replace it. */
export function ValuePhoto({ productId, valueId, label, path }: { productId: string; valueId: string; label: string; path: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [state, setState] = useState<ActionState>(null);
  const [, start] = useTransition();

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setState({ ok: false, message: "Pick an image." });
    setState(null);
    try {
      setBusy("Uploading…");
      const blob = await toWebp(file);
      const p = `products/${productId}/${crypto.randomUUID()}.webp`;
      const { error } = await createClient().storage.from(MEDIA_BUCKET).upload(p, blob, { contentType: "image/webp", cacheControl: "31536000" });
      if (error) throw error;
      setState(await setValuePhoto(productId, valueId, p));
      start(() => router.refresh());
    } catch {
      setState({ ok: false, message: "Upload failed. Try again." });
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy("Removing…");
    setState(await setValuePhoto(productId, valueId, null));
    setBusy(null);
    start(() => router.refresh());
  }

  return (
    <div className="grid content-start gap-1.5">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void upload(e.dataTransfer.files[0]);
        }}
        disabled={busy !== null}
        className={`relative grid aspect-square place-items-center overflow-hidden rounded-2xl border-2 border-dashed text-xs text-muted ${path ? "border-transparent bg-[#fbf4e9]" : "border-line bg-white hover:border-plum/40"}`}
        aria-label={path ? `Replace the ${label} photo` : `Add a ${label} photo`}
      >
        {path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(path)!} alt="" className="size-full object-contain" />
        ) : (
          <span className="px-1 text-center">{busy ?? "Add"}</span>
        )}
        {path && busy && <span className="absolute inset-0 grid place-items-center bg-white/75 font-medium text-plum">{busy}</span>}
      </button>
      <span className="truncate text-xs font-medium">{label}</span>
      {path && !busy && (
        <button type="button" className="justify-self-start text-xs text-muted underline-offset-4 hover:underline" onClick={remove}>
          Remove
        </button>
      )}
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => void upload(e.target.files?.[0])} />
      {state && !state.ok && <p className="text-xs text-[#a33a52]" role="alert">{state.message}</p>}
    </div>
  );
}
