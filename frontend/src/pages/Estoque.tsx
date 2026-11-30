import { useEffect, useState } from "react";
import { ArrowLeftRight, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Chips, Empty, Field, NSelect, PageHeader, Pill, Progress, SearchBox, TInput, opts } from "@/components/common";
import { MovementDialog } from "@/components/MovementDialog";
import { apiDelete, apiPost, apiPut } from "@/lib/api";
import { UNITS, brl, dateTimeBR, lookup, num, useAction, useJobs, useList, useMaterials } from "@/lib/format";
import type { Material, MaterialIn, Movement } from "@/lib/types";

const EMPTY: MaterialIn = { sku: "", name: "", category: "Elétrico", unit: "un", stock: 0, min_stock: 0, unit_cost: 0 };

export default function Estoque() {
  const { data: mats } = useMaterials();
  const { data: moves } = useList<Movement>("movements");
  const { data: jobs } = useJobs();
  const act = useAction();
  const [tab, setTab] = useState("materiais");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [form, setForm] = useState<{ open: boolean; m?: Material }>({ open: false });
  const [mv, setMv] = useState<{ open: boolean; id?: string }>({ open: false });
  const mmap = lookup(mats);
  const jmap = lookup(jobs);
  const list = (mats ?? []).filter((m) => (!cat || (cat === "baixo" ? m.stock <= m.min_stock : m.category === cat)) && (!q || `${m.name} ${m.sku}`.toLowerCase().includes(q.toLowerCase())));
  const value = (mats ?? []).reduce((s, m) => s + m.stock * m.unit_cost, 0);

  return (
    <div>
      <PageHeader title="Estoque & Materiais" subtitle={`Valor em estoque: ${brl(value)}`}
        actions={<>
          <Button variant="outline" className="h-12" onClick={() => setMv({ open: true })} data-testid="stock-movement-btn"><ArrowLeftRight className="size-4" /> Movimentar</Button>
          <Button className="h-12 font-bold" onClick={() => setForm({ open: true })} data-testid="stock-new-btn"><Plus className="size-4" /> Novo material</Button>
        </>} />
      <Chips testid="stock-tabs" value={tab} onChange={setTab} options={[{ value: "materiais", label: "Catálogo" }, { value: "movimentos", label: "Movimentações" }]} />
      {tab === "materiais" ? (
        <>
          <div className="flex flex-col gap-3 my-4">
            <SearchBox testid="stock-search" value={q} onChange={setQ} placeholder="Buscar material ou código..." />
            <Chips testid="stock-filter" value={cat} onChange={setCat} options={[{ value: "", label: "Todos" }, { value: "Elétrico", label: "Elétrico" }, { value: "Civil", label: "Civil" }, { value: "baixo", label: "Estoque baixo" }]} />
          </div>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3" data-testid="stock-list">
            {list.map((m) => {
              const low = m.stock <= m.min_stock;
              return (
                <div key={m.id} className={`rounded-2xl border bg-panel p-4 flex flex-col gap-3 ${low ? "border-[#F85149]/50" : "border-line"}`} data-testid={`stock-item-${m.id}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><div className="font-semibold">{m.name}</div><div className="text-xs font-mono text-muted-foreground">{m.sku} · {brl(m.unit_cost)}/{m.unit}</div></div>
                    <Pill s={m.category} />
                  </div>
                  <div>
                    <div className="flex justify-between items-end mb-1">
                      <span className={`font-mono text-xl font-bold ${low ? "text-[#FF7B72]" : ""}`} data-testid={`stock-qty-${m.id}`}>{num(m.stock)} <span className="text-sm text-muted-foreground">{m.unit}</span></span>
                      <span className="text-xs text-muted-foreground">mín. {num(m.min_stock)}</span>
                    </div>
                    <Progress value={m.min_stock ? (m.stock / (m.min_stock * 2)) * 100 : 100} tone={low ? "bad" : "good"} />
                    {low && <div className="text-xs text-[#FFA198] font-semibold mt-1" data-testid={`stock-low-${m.id}`}>Estoque baixo — repor</div>}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" className="h-10 flex-1 font-bold" onClick={() => setMv({ open: true, id: m.id })} data-testid={`stock-move-${m.id}`}><ArrowLeftRight className="size-4" /> Movimentar</Button>
                    <Button size="sm" variant="outline" className="h-10" onClick={() => setForm({ open: true, m })} data-testid={`stock-edit-${m.id}`} aria-label="Editar"><Pencil className="size-4" /></Button>
                    <Button size="sm" variant="ghost" className="h-10 text-[#FF7B72]" onClick={() => confirm(`Excluir ${m.name}?`) && act.mutate(() => apiDelete(`/materials/${m.id}`), { onSuccess: () => toast.success("Material excluído") })} data-testid={`stock-delete-${m.id}`} aria-label="Excluir"><Trash2 className="size-4" /></Button>
                  </div>
                </div>
              );
            })}
            {mats && !list.length && <Empty text="Nenhum material encontrado." testid="stock-empty" />}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2 mt-4" data-testid="movements-list">
          {(moves ?? []).map((x) => {
            const m = mmap[x.material_id];
            return (
              <div key={x.id} className="rounded-xl border border-line bg-panel p-3 flex items-center gap-3" data-testid={`movement-row-${x.id}`}>
                <Pill s={x.type} />
                <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{m?.name ?? "Material removido"}</div><div className="text-xs text-muted-foreground truncate">{dateTimeBR(x.created_at)}{x.job_id ? ` · ${jmap[x.job_id]?.title ?? "Obra"}` : ""}{x.note ? ` · ${x.note}` : ""}</div></div>
                <span className="font-mono font-bold shrink-0">{x.type === "Entrada" || x.type === "Devolução" || (x.type === "Ajuste" && x.quantity > 0) ? "+" : x.type === "Consumido" ? "" : "−"}{num(Math.abs(x.quantity))} {m?.unit}</span>
              </div>
            );
          })}
          {moves && !moves.length && <Empty text="Nenhuma movimentação registrada." />}
        </div>
      )}
      <MaterialForm open={form.open} m={form.m} onOpenChange={(v) => setForm({ ...form, open: v })} />
      <MovementDialog open={mv.open} materialId={mv.id} onOpenChange={(v) => setMv({ ...mv, open: v })} />
    </div>
  );
}

function MaterialForm({ open, m, onOpenChange }: { open: boolean; m?: Material; onOpenChange: (v: boolean) => void }) {
  const [f, setF] = useState<MaterialIn>(EMPTY);
  const act = useAction();
  useEffect(() => { if (open) { if (m) { const { id: _i, ...rest } = m; setF(rest); } else setF(EMPTY); } }, [open, m]);
  const save = () => {
    if (!f.name.trim()) { toast.error("Informe o nome do material."); return; }
    act.mutate(() => (m ? apiPut(`/materials/${m.id}`, f) : apiPost("/materials", f)), { onSuccess: () => { toast.success("Material salvo"); onOpenChange(false); } });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-panel border-line max-h-[92vh] overflow-y-auto" data-testid="material-form-dialog">
        <DialogHeader><DialogTitle className="font-heading text-xl">{m ? "Editar material" : "Novo material"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nome" className="col-span-2"><TInput data-testid="material-form-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Cabo flexível 4mm²" /></Field>
          <Field label="Código / SKU"><TInput data-testid="material-form-sku" value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} /></Field>
          <Field label="Categoria"><NSelect testid="material-form-category" value={f.category} onChange={(v) => setF({ ...f, category: v as MaterialIn["category"] })} options={opts(["Elétrico", "Civil"])} /></Field>
          <Field label="Unidade"><NSelect testid="material-form-unit" value={f.unit} onChange={(v) => setF({ ...f, unit: v as MaterialIn["unit"] })} options={opts(UNITS)} /></Field>
          <Field label="Custo unitário (R$)"><TInput type="number" inputMode="decimal" data-testid="material-form-cost" value={f.unit_cost} onChange={(e) => setF({ ...f, unit_cost: Number(e.target.value) })} /></Field>
          <Field label="Estoque atual"><TInput type="number" inputMode="decimal" data-testid="material-form-stock" value={f.stock} disabled={!!m} onChange={(e) => setF({ ...f, stock: Number(e.target.value) })} /></Field>
          <Field label="Estoque mínimo"><TInput type="number" inputMode="decimal" data-testid="material-form-min" value={f.min_stock} onChange={(e) => setF({ ...f, min_stock: Number(e.target.value) })} /></Field>
          {m && <p className="col-span-2 text-xs text-muted-foreground">Para alterar a quantidade use "Movimentar" (entrada, ajuste, alocação, consumo ou devolução).</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="h-12 font-bold" onClick={save} disabled={act.isPending} data-testid="material-form-submit">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
