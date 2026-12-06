"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/admin/form-bits";
import type { ActionState } from "@/lib/admin/state";
import { saveOptions, type OptionInput } from "../actions";

type Opt = { key: string; id?: string; name_en: string; name_ar: string; values: { key: string; id?: string; label_en: string; label_ar: string; color?: string | null }[] };

const PRESETS = [
  { name_en: "Flavor", name_ar: "الطعم" },
  { name_en: "Pack", name_ar: "العدد" },
  { name_en: "Size", name_ar: "الحجم" },
];

let n = 0;
const k = () => `k${++n}`;
const toState = (options: OptionInput[]): Opt[] =>
  options.map((o) => ({ ...o, key: o.id ?? k(), values: o.values.map((v) => ({ ...v, key: v.id ?? k() })) }));

/** Edit up to 3 options and their values; saving rebuilds the variants. */
export function OptionsEditor({ productId, options }: { productId: string; options: OptionInput[] }) {
  const router = useRouter();
  const [list, setList] = useState<Opt[]>(() => toState(options));
  const [prev, setPrev] = useState(options);
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<ActionState>(null);
  const [pending, start] = useTransition();

  if (options !== prev) {
    setPrev(options);
    setList(toState(options));
    setDirty(false);
  }

  const edit = (fn: (l: Opt[]) => Opt[]) => {
    setList((l) => fn(structuredClone(l)));
    setDirty(true);
    setState(null);
  };

  function save() {
    start(async () => {
      const payload: OptionInput[] = list.map((o) => ({
        id: o.id,
        name_en: o.name_en,
        name_ar: o.name_ar,
        values: o.values.map((v) => ({ id: v.id, label_en: v.label_en, label_ar: v.label_ar, color: v.color ?? null })),
      }));
      const res = await saveOptions(productId, payload);
      setState(res);
      if (res?.ok) {
        setDirty(false);
        router.refresh();
      }
    });
  }

  const unused = PRESETS.filter((p) => !list.some((o) => o.name_en.toLowerCase() === p.name_en.toLowerCase()));

  return (
    <div className="grid gap-4">
      {list.length === 0 && <p className="text-sm text-muted">No options: the product sells as one item with one price.</p>}

      {list.map((o, oi) => (
        <div key={o.key} className="grid gap-3 rounded-2xl border border-line bg-page/40 p-4">
          <div className="flex flex-wrap items-end gap-2">
            <label className="field min-w-36 flex-1">
              <span className="hint">Option name (English)</span>
              <input className="input" value={o.name_en} placeholder="Flavor" onChange={(e) => edit((l) => ((l[oi].name_en = e.target.value), l))} />
            </label>
            <label className="field min-w-36 flex-1">
              <span className="hint">Option name (Arabic)</span>
              <input className="input" dir="rtl" value={o.name_ar} placeholder="الطعم" onChange={(e) => edit((l) => ((l[oi].name_ar = e.target.value), l))} />
            </label>
            <button type="button" className="btn btn-ghost btn-sm text-rose" onClick={() => edit((l) => l.filter((_, i) => i !== oi))}>
              Remove option
            </button>
          </div>

          <div className="grid gap-2">
            <span className="hint">Values · the circle is an optional color the store shows as a dot</span>
            {o.values.map((v, vi) => (
              <div key={v.key} className="flex items-center gap-2">
                <span className="num w-5 text-center text-xs text-muted">{vi + 1}</span>
                <label
                  className={`relative grid size-9 flex-none cursor-pointer place-items-center rounded-full ${v.color ? "shadow-[inset_0_0_0_1px_rgb(85_66_74/0.2)]" : "border-[1.5px] border-dashed border-plum/30 text-[11px] text-muted"}`}
                  style={v.color ? { background: v.color } : undefined}
                  title={v.color ? "Change the color" : "Add a color (optional)"}
                >
                  {!v.color && "+"}
                  <input
                    type="color"
                    className="sr-only"
                    value={v.color ?? "#a0673f"}
                    aria-label={`Color of ${v.label_en || "value"}`}
                    onChange={(e) => edit((l) => ((l[oi].values[vi].color = e.target.value), l))}
                  />
                </label>
                <input
                  className="input min-w-0 flex-1"
                  value={v.label_en}
                  placeholder="English"
                  aria-label={`Value ${vi + 1} in English`}
                  onChange={(e) => edit((l) => ((l[oi].values[vi].label_en = e.target.value), l))}
                />
                <input
                  className="input min-w-0 flex-1"
                  dir="rtl"
                  value={v.label_ar}
                  placeholder="عربي"
                  aria-label={`Value ${vi + 1} in Arabic`}
                  onChange={(e) => edit((l) => ((l[oi].values[vi].label_ar = e.target.value), l))}
                />
                {v.color && (
                  <button
                    type="button"
                    className="flex-none text-xs text-muted underline-offset-4 hover:underline"
                    onClick={() => edit((l) => ((l[oi].values[vi].color = null), l))}
                  >
                    No color
                  </button>
                )}
                <button
                  type="button"
                  className="grid size-9 flex-none place-items-center rounded-full text-muted hover:bg-blush disabled:opacity-30"
                  disabled={vi === 0}
                  aria-label="Move up"
                  onClick={() => edit((l) => (([l[oi].values[vi - 1], l[oi].values[vi]] = [l[oi].values[vi], l[oi].values[vi - 1]]), l))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="grid size-9 flex-none place-items-center rounded-full text-muted hover:bg-blush hover:text-rose"
                  aria-label={`Remove ${v.label_en || "value"}`}
                  onClick={() => edit((l) => ((l[oi].values = l[oi].values.filter((_, i) => i !== vi)), l))}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-ghost btn-sm justify-self-start"
              onClick={() => edit((l) => (l[oi].values.push({ key: k(), label_en: "", label_ar: "" }), l))}
            >
              + Add value
            </button>
          </div>
        </div>
      ))}

      {list.length < 3 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => edit((l) => [...l, { key: k(), name_en: "", name_ar: "", values: [{ key: k(), label_en: "", label_ar: "" }] }])}
          >
            + Add option
          </button>
          {unused.map((p) => (
            <button
              key={p.name_en}
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => edit((l) => [...l, { key: k(), ...p, values: [{ key: k(), label_en: "", label_ar: "" }] }])}
            >
              + {p.name_en}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button type="button" className="btn btn-primary" onClick={save} disabled={!dirty || pending}>
          {pending ? "Saving…" : "Save options"}
        </button>
        {dirty && !pending && (
          <button type="button" className="btn btn-ghost" onClick={() => (setList(toState(options)), setDirty(false), setState(null))}>
            Undo changes
          </button>
        )}
        {dirty && <span className="text-sm text-muted">Removing a value removes its variants and prices.</span>}
      </div>
      <Notice state={state} />
    </div>
  );
}
