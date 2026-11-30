import { useEffect, useState } from "react";
import { CheckCircle2, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Chips, Empty, Field, Kpi, NSelect, PageHeader, Pill, SearchBox, TArea, TInput, opts } from "@/components/common";
import { apiDelete, apiPost, apiPut } from "@/lib/api";
import { PAYABLE_CATEGORIES, brl, dateBR, lookup, num, todayLocal, useAction, useJobs, useList, useMaterials } from "@/lib/format";
import type { Payable, PayableIn } from "@/lib/types";

const EMPTY: PayableIn = { description: "", category: "Materiais Elétricos", supplier: "", job_id: null, due_date: "", paid_date: "", amount: 0, status: "Pendente", notes: "", recurring: false, material_id: null, material_qty: 0 };

export default function ContasPagar() {
  const { data: pays } = useList<Payable>("payables");
  const { data: jobs } = useJobs();
  const { data: mats } = useMaterials();
  const jmap = lookup(jobs);
  const mmap = lookup(mats);
  const act = useAction();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<{ open: boolean; p?: Payable }>({ open: false });
  const [pay, setPay] = useState<Payable | null>(null);
  const [payForm, setPayForm] = useState({ date: todayLocal(), stock: true });
  const list = (pays ?? []).filter((p) => (!status || p.status === status) && (!q || `${p.description} ${p.supplier} ${p.category}`.toLowerCase().includes(q.toLowerCase())));
  const sum = (s: string) => (pays ?? []).filter((p) => p.status === s).reduce((a, p) => a + p.amount, 0);

  return (
    <div>
      <PageHeader title="Contas a Pagar" subtitle="Fornecedores, materiais, mão de obra e despesas recorrentes"
        actions={<Button className="h-12 font-bold" onClick={() => setForm({ open: true })} data-testid="payables-new-btn"><Plus className="size-4" /> Nova conta</Button>} />
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Kpi testid="payables-pending" label="Pendente" value={brl(sum("Pendente"))} tone="amber" />
        <Kpi testid="payables-overdue" label="Atrasado" value={brl(sum("Atrasado"))} tone="bad" />
        <Kpi testid="payables-paid" label="Pago" value={brl(sum("Pago"))} tone="good" />
      </div>
      <div className="flex flex-col gap-3 mb-4">
        <SearchBox testid="payables-search" value={q} onChange={setQ} placeholder="Buscar descrição, fornecedor..." />
        <Chips testid="payables-filter-status" value={status} onChange={setStatus} options={opts(["Pendente", "Atrasado", "Pago"], "Todas")} />
      </div>
      <div className="flex flex-col gap-2" data-testid="payables-list">
        {list.map((p) => (
          <div key={p.id} className="rounded-2xl border border-line bg-panel p-4 flex flex-col sm:flex-row sm:items-center gap-3 animate-rise" data-testid={`payable-row-${p.id}`}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap"><span className="font-semibold">{p.description}</span>{p.recurring && <Repeat className="size-3.5 text-muted-foreground" />}</div>
              <div className="text-xs text-muted-foreground">{p.category}{p.supplier ? ` · ${p.supplier}` : ""} · {p.job_id ? jmap[p.job_id]?.title ?? "Obra" : "Despesa geral"}</div>
              <div className="text-xs text-muted-foreground">Vencimento {dateBR(p.due_date)}{p.paid_date ? ` · pago em ${dateBR(p.paid_date)}` : ""}{p.material_id ? ` · ${num(p.material_qty)} ${mmap[p.material_id]?.unit ?? ""} de ${mmap[p.material_id]?.name ?? "material"}${p.stock_applied ? " (no estoque)" : ""}` : ""}</div>
            </div>
            <div className="flex items-center gap-2 justify-between sm:justify-end">
              <div className="text-right"><div className="font-mono font-bold">{brl(p.amount)}</div><Pill s={p.status} testid={`payable-status-${p.id}`} /></div>
              {p.status !== "Pago" && <Button className="h-11 font-bold" onClick={() => { setPay(p); setPayForm({ date: todayLocal(), stock: !!p.material_id }); }} data-testid={`payable-pay-${p.id}`}><CheckCircle2 className="size-4" /> Pagar</Button>}
              <Button variant="outline" className="h-11" onClick={() => setForm({ open: true, p })} data-testid={`payable-edit-${p.id}`} aria-label="Editar"><Pencil className="size-4" /></Button>
              <Button variant="ghost" className="h-11 text-[#FF7B72]" onClick={() => confirm("Excluir esta conta?") && act.mutate(() => apiDelete(`/payables/${p.id}`), { onSuccess: () => toast.success("Conta excluída") })} data-testid={`payable-delete-${p.id}`} aria-label="Excluir"><Trash2 className="size-4" /></Button>
            </div>
          </div>
        ))}
        {pays && !list.length && <Empty text="Nenhuma conta encontrada." testid="payables-empty" />}
      </div>
      <PayableForm open={form.open} p={form.p} onOpenChange={(v) => setForm({ ...form, open: v })} />
      <Dialog open={!!pay} onOpenChange={(v) => !v && setPay(null)}>
        <DialogContent className="bg-panel border-line" data-testid="pay-dialog">
          <DialogHeader><DialogTitle className="font-heading text-xl">Registrar pagamento</DialogTitle></DialogHeader>
          {pay && <p className="text-sm text-muted-foreground">{pay.description} · {brl(pay.amount)}</p>}
          <Field label="Data do pagamento"><TInput type="date" data-testid="pay-date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} /></Field>
          {pay?.material_id && !pay.stock_applied && (
            <label className="flex items-center gap-3 rounded-xl border border-line bg-background p-3 min-h-[52px]">
              <input type="checkbox" className="size-5 accent-[#FF9F1C]" checked={payForm.stock} onChange={(e) => setPayForm({ ...payForm, stock: e.target.checked })} data-testid="pay-apply-stock" />
              <span className="text-sm">Dar Entrada de Estoque: +{num(pay.material_qty)} {mmap[pay.material_id]?.unit} de {mmap[pay.material_id]?.name}</span>
            </label>
          )}
          <DialogFooter>
            <Button variant="outline" className="h-12" onClick={() => setPay(null)}>Cancelar</Button>
            <Button className="h-12 font-bold" data-testid="pay-submit" onClick={() => pay && act.mutate(() => apiPost(`/payables/${pay.id}/pay`, { paid_date: payForm.date, apply_stock: payForm.stock }), { onSuccess: () => { toast.success("Pagamento registrado"); setPay(null); } })}>Confirmar pagamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PayableForm({ open, p, onOpenChange }: { open: boolean; p?: Payable; onOpenChange: (v: boolean) => void }) {
  const { data: jobs } = useJobs();
  const { data: mats } = useMaterials();
  const [f, setF] = useState<PayableIn>(EMPTY);
  const act = useAction();
  useEffect(() => { if (open) { if (p) { const { id: _i, stock_applied: _s, ...rest } = p; setF(rest); } else setF({ ...EMPTY, due_date: todayLocal() }); } }, [open, p]);
  const isMat = f.category.startsWith("Materiais");
  const save = () => {
    if (!f.description.trim() || !f.amount || !f.due_date) { toast.error("Preencha descrição, valor e vencimento."); return; }
    const body = { ...f, status: f.status === "Atrasado" ? "Pendente" : f.status, paid_date: f.status === "Pago" ? f.paid_date || todayLocal() : f.paid_date };
    act.mutate(() => (p ? apiPut(`/payables/${p.id}`, body) : apiPost("/payables", body)), { onSuccess: () => { toast.success("Conta salva"); onOpenChange(false); } });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-panel border-line max-h-[92vh] overflow-y-auto sm:max-w-xl" data-testid="payable-form-dialog">
        <DialogHeader><DialogTitle className="font-heading text-xl">{p ? "Editar conta a pagar" : "Nova conta a pagar"}</DialogTitle></DialogHeader>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Descrição" className="sm:col-span-2"><TInput data-testid="payable-form-description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ex.: NF 1234 - Distribuidora" /></Field>
          <Field label="Categoria"><NSelect testid="payable-form-category" value={f.category} onChange={(v) => setF({ ...f, category: v })} options={opts(PAYABLE_CATEGORIES)} /></Field>
          <Field label="Fornecedor"><TInput data-testid="payable-form-supplier" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
          <Field label="Valor (R$)"><TInput type="number" inputMode="decimal" data-testid="payable-form-amount" value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} /></Field>
          <Field label="Vencimento"><TInput type="date" data-testid="payable-form-due" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field>
          <Field label="Obra vinculada" className="sm:col-span-2"><NSelect testid="payable-form-job" value={f.job_id ?? ""} onChange={(v) => setF({ ...f, job_id: v || null })} placeholder="Despesa geral (sem obra)" options={(jobs ?? []).map((j) => ({ value: j.id, label: j.title }))} /></Field>
          <Field label="Status"><NSelect testid="payable-form-status" value={f.status === "Atrasado" ? "Pendente" : f.status} onChange={(v) => setF({ ...f, status: v as PayableIn["status"] })} options={opts(["Pendente", "Pago"])} /></Field>
          <Field label="Data de pagamento"><TInput type="date" data-testid="payable-form-paid" value={f.paid_date} onChange={(e) => setF({ ...f, paid_date: e.target.value })} /></Field>
          {isMat && (<>
            <Field label="Material (entrada no estoque)"><NSelect testid="payable-form-material" value={f.material_id ?? ""} onChange={(v) => setF({ ...f, material_id: v || null })} placeholder="Nenhum" options={(mats ?? []).map((m) => ({ value: m.id, label: m.name }))} /></Field>
            <Field label="Quantidade comprada"><TInput type="number" inputMode="decimal" data-testid="payable-form-material-qty" value={f.material_qty || ""} onChange={(e) => setF({ ...f, material_qty: Number(e.target.value) })} /></Field>
          </>)}
          <label className="sm:col-span-2 flex items-center gap-3 min-h-[44px]"><input type="checkbox" className="size-5 accent-[#FF9F1C]" checked={f.recurring} onChange={(e) => setF({ ...f, recurring: e.target.checked })} data-testid="payable-form-recurring" /><span className="text-sm">Despesa recorrente (mensal)</span></label>
          <Field label="Observações" className="sm:col-span-2"><TArea data-testid="payable-form-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="h-12 font-bold" onClick={save} disabled={act.isPending} data-testid="payable-form-submit">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
