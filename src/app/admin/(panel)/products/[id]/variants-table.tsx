"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/admin/form-bits";
import type { ActionState } from "@/lib/admin/state";
import { saveVariants } from "../actions";

type Row = { id: string; labels: string[]; price: number | null; cost: number | null; is_active: boolean; sku: string | null };
type Edit = { id: string; labels: string[]; price: string; cost: string; is_active: boolean; sku: string };

const toEdit = (rows: Row[]): Edit[] =>
  rows.map((r) => ({ ...r, price: r.price === null ? "" : String(r.price), cost: r.cost === null ? "" : String(r.cost), sku: r.sku ?? "" }));

/** One row per variant: on/off, price, cost. A bar on top fills a price into many rows at once. */
export function VariantsTable({ productId, rows, optionNames }: { productId: string; rows: Row[]; optionNames: string[] }) {
  const router = useRouter();
  const [list, setList] = useState(() => toEdit(rows));
  const [prev, setPrev] = useState(rows);
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<ActionState>(null);
  const [pending, start] = useTransition();
  const [match, setMatch] = useState("");
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkCost, setBulkCost] = useState("");

  if (rows !== prev) {
    setPrev(rows);
    setList(toEdit(rows));
    setDirty(false);
  }

  // "Apply to": every value of every option, e.g. "Pack: 3 pouches".
  const targets = useMemo(() => {
    const out: { key: string; label: string; col: number; value: string }[] = [];
    optionNames.forEach((name, col) => {
      const seen = new Set<string>();
      for (const r of rows) {
        const v = r.labels[col];
        if (v && !seen.has(v)) {
          seen.add(v);
          out.push({ key: `${col}:${v}`, label: `${name}: ${v}`, col, value: v });
        }
      }
    });
    return out;
  }, [rows, optionNames]);

  const set = (i: number, patch: Partial<Edit>) => {
    setList((l) => l.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setDirty(true);
    setState(null);
  };

  function applyBulk() {
    const t = targets.find((x) => x.key === match);
    setList((l) =>
      l.map((r) =>
        !t || r.labels[t.col] === t.value
          ? { ...r, ...(bulkPrice !== "" && { price: bulkPrice }), ...(bulkCost !== "" && { cost: bulkCost }) }
          : r,
      ),
    );
    setDirty(true);
    setState(null);
  }

  function save() {
    const parse = (s: string) => (s.trim() === "" ? null : Number(s));
    start(async () => {
      const res = await saveVariants(
        productId,
        list.map((r) => ({ id: r.id, price: parse(r.price), cost: parse(r.cost), is_active: r.is_active, sku: r.sku || null })),
      );
      setState(res);
      if (res?.ok) setDirty(false);
      router.refresh();
    });
  }

  if (!list.length) return <p className="text-sm text-muted">No variants yet. Save the options first.</p>;

  return (
    <div className="grid gap-4">
      {list.length > 1 && (
        <div className="flex flex-wrap items-end gap-2 rounded-2xl bg-page/60 p-3">
          <label className="field min-w-44 flex-1">
            <span className="hint">Fill many at once</span>
            <select className="input" value={match} onChange={(e) => setMatch(e.target.value)}>
              <option value="">All variants</option>
              {targets.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field w-28">
            <span className="hint">Price</span>
            <input className="input num" inputMode="decimal" value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} />
          </label>
          <label className="field w-28">
            <span className="hint">Cost</span>
            <input className="input num" inputMode="decimal" value={bulkCost} onChange={(e) => setBulkCost(e.target.value)} />
          </label>
          <button type="button" className="btn btn-secondary btn-sm mb-1" onClick={applyBulk} disabled={bulkPrice === "" && bulkCost === ""}>
            Apply
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[560px] border-collapse text-[15px]">
          <thead>
            <tr className="bg-page text-sm">
              <th className="w-14 px-3 py-2.5 text-start font-medium text-plum">On</th>
              <th className="px-3 py-2.5 text-start font-medium text-plum">{optionNames.length ? optionNames.join(" · ") : "Variant"}</th>
              <th className="w-32 px-3 py-2.5 text-start font-medium text-plum">Price (EGP)</th>
              <th className="w-32 px-3 py-2.5 text-start font-medium text-plum">Cost</th>
              <th className="w-36 px-3 py-2.5 text-start font-medium text-plum">SKU</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r, i) => {
              const name = r.labels.length ? r.labels.join(" · ") : "Default";
              const newGroup = i > 0 && r.labels[0] !== list[i - 1].labels[0] && optionNames.length > 1;
              return (
                <tr key={r.id} className={`${newGroup ? "border-t-2 border-plum/15" : "border-t border-line"} ${r.is_active ? "" : "bg-page/50 text-muted"}`}>
                  <td className="px-3 py-1.5">
                    <input type="checkbox" className="size-5 accent-plum" checked={r.is_active} onChange={(e) => set(i, { is_active: e.target.checked })} aria-label={`Sell ${name}`} />
                  </td>
                  <td className="px-3 py-1.5 font-medium">{name}</td>
                  <td className="px-3 py-1.5">
                    <input
                      className={`input num py-1.5 ${r.is_active && r.price === "" ? "border-rose/60" : ""}`}
                      inputMode="decimal"
                      value={r.price}
                      placeholder="—"
                      onChange={(e) => set(i, { price: e.target.value })}
                      aria-label={`Price of ${name}`}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input className="input num py-1.5" inputMode="decimal" value={r.cost} placeholder="—" onChange={(e) => set(i, { cost: e.target.value })} aria-label={`Cost of ${name}`} />
                  </td>
                  <td className="px-3 py-1.5">
                    <input className="input py-1.5 text-sm" value={r.sku} onChange={(e) => set(i, { sku: e.target.value })} aria-label={`SKU of ${name}`} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={save} disabled={!dirty || pending}>
          {pending ? "Saving…" : "Save prices"}
        </button>
        <span className="text-sm text-muted">SKU is the code your ERP will use. Optional.</span>
      </div>
      <Notice state={state} />
    </div>
  );
}
