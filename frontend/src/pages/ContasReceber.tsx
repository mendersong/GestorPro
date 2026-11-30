import { useEffect, useState } from "react";
import { HandCoins, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Chips, Empty, Field, Kpi, NSelect, PageHeader, Pill, Progress, SearchBox, TInput, opts } from "@/components/common";
import { apiDelete, apiPost, apiPut } from "@/lib/api";
import { PAY_METHODS, brl, dateBR, lookup, todayLocal, useAction, useClients, useJobs, useList } from "@/lib/format";
import type { Quote, Receivable, ReceivableIn } from "@/lib/types";

const EMPTY: ReceivableIn = { client_id: "", job_id: null, quote_id: null, description: "", issue_date: "", due_date: "", received_date: "", amount: 0, received_amount: 0, status: "A Receber", method: "Pix" };

export default function ContasReceber() {
  const { data: recs } = useList<Receivable>("receivables");
  const { data: clients } = useClients();
  const { data: jobs } = useJobs();
  const cmap = lookup(clients);
  const jmap = lookup(jobs);
  const act = useAction();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<{ open: boolean; r?: Receivable }>({ open: false });
  const [rec, setRec] = useState<Receivable | null>(null);
  const [rf, setRf] = useState({ amount: "", date: todayLocal(), method: "Pix" });
  const list = (recs ?? []).filter((r) => (!status || r.status === status) && (!q || `${r.description} ${cmap[r.client_id]?.name ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const open = (recs ?? []).reduce((s, r) => s + r.amount - r.received_amount, 0);
  const late = (recs ?? []).filter((r) => r.status === "Em Atraso").reduce((s, r) => s + r.amount - r.received_amount, 0);
  const got = (recs ?? []).reduce((s, r) => s + r.received_amount, 0);

  return (
    <div>
      <PageHeader title="Contas a Receber" subtitle="Faturas, parcelas de obras e recebimentos"
        actions={<Button className="h-12 font-bold" onClick={() => setForm({ open: true })} data-testid="receivables-new-btn"><Plus className="size-4" /> Nova cobrança</Button>} />
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Kpi testid="receivables-open" label="A receber" value={brl(open)} tone="amber" />
        <Kpi testid="receivables-late" label="Em atraso" value={brl(late)} tone="bad" />
        <Kpi testid="receivables-received" label="Recebido" value={brl(got)} tone="good" />
      </div>
      <div className="flex flex-col gap-3 mb-4">
        <SearchBox testid="receivables-search" value={q} onChange={setQ} placeholder="Buscar descrição ou cliente..." />
        <Chips testid="receivables-filter-status" value={status} onChange={setStatus} options={opts(["A Receber", "Recebido Parcial", "Recebido", "Em Atraso"], "Todas")} />
      </div>
      <div className="flex flex-col gap-2" data-testid="receivables-list">
        {list.map((r) => (
          <div key={r.id} className="rounded-2xl border border-line bg-panel p-4 flex flex-col sm:flex-row sm:items-center gap-3 animate-rise" data-testid={`receivable-row-${r.id}`}>
            <div className="flex-1 min-w-0">
              <div className="font-semibold">{r.description}</div>
              <div className="text-xs text-muted-foreground">{cmap[r.client_id]?.name ?? "—"}{r.job_id ? ` · ${jmap[r.job_id]?.title ?? "Obra"}` : ""} · {r.method}</div>
              <div className="text-xs text-muted-foreground">Emissão {dateBR(r.issue_date)} · Vencimento {dateBR(r.due_date)}{r.received_date ? ` · recebido em ${dateBR(r.received_date)}` : ""}</div>
              {r.received_amount > 0 && r.received_amount < r.amount && <div className="mt-2 max-w-xs"><Progress value={(r.received_amount / r.amount) * 100} tone="good" /><div className="text-xs mt-1">{brl(r.received_amount)} de {brl(r.amount)}</div></div>}
            </div>
            <div className="flex items-center gap-2 justify-between sm:justify-end">
              <div className="text-right"><div className="font-mono font-bold">{brl(r.amount)}</div><Pill s={r.status} testid={`receivable-status-${r.id}`} /></div>
              {r.status !== "Recebido" && <Button className="h-11 font-bold" onClick={() => { setRec(r); setRf({ amount: String(Math.round((r.amount - r.received_amount) * 100) / 100), date: todayLocal(), method: r.method }); }} data-testid={`receivable-receive-${r.id}`}><HandCoins className="size-4" /> Receber</Button>}
              <Button variant="outline" className="h-11" onClick={() => setForm({ open: true, r })} data-testid={`receivable-edit-${r.id}`} aria-label="Editar"><Pencil className="size-4" /></Button>
              <Button variant="ghost" className="h-11 text-[#FF7B72]" onClick={() => confirm("Excluir esta cobrança?") && act.mutate(() => apiDelete(`/receivables/${r.id}`), { onSuccess: () => toast.success("Cobrança excluída") })} data-testid={`receivable-delete-${r.id}`} aria-label="Excluir"><Trash2 className="size-4" /></Button>
            </div>
          </div>
        ))}
        {recs && !list.length && <Empty text="Nenhuma cobrança encontrada." testid="receivables-empty" />}
      </div>
      <ReceivableForm open={form.open} r={form.r} onOpenChange={(v) => setForm({ ...form, open: v })} />
      <Dialog open={!!rec} onOpenChange={(v) => !v && setRec(null)}>
        <DialogContent className="bg-panel border-line" data-testid="receive-dialog">
          <DialogHeader><DialogTitle className="font-heading text-xl">Registrar recebimento</DialogTitle></DialogHeader>
          {rec && <p className="text-sm text-muted-foreground">{rec.description} · saldo {brl(rec.amount - rec.received_amount)}</p>}
          <Field label="Valor recebido (R$)"><TInput data-testid="receive-amount" inputMode="decimal" value={rf.amount} onChange={(e) => setRf({ ...rf, amount: e.target.value })} /></Field>
          <Field label="Data"><TInput type="date" data-testid="receive-date" value={rf.date} onChange={(e) => setRf({ ...rf, date: e.target.value })} /></Field>
          <Field label="Forma de pagamento"><Chips testid="receive-method" value={rf.method} onChange={(v) => setRf({ ...rf, method: v })} options={opts(PAY_METHODS)} /></Field>
          <DialogFooter>
            <Button variant="outline" className="h-12" onClick={() => setRec(null)}>Cancelar</Button>
            <Button className="h-12 font-bold" data-testid="receive-submit" onClick={() => {
              const v = parseFloat(rf.amount.replace(",", "."));
              if (!rec || !v) { toast.error("Informe o valor."); return; }
              act.mutate(() => apiPost(`/receivables/${rec.id}/receive`, { amount: v, received_date: rf.date, method: rf.method }), { onSuccess: () => { toast.success("Recebimento registrado"); setRec(null); } });
            }}>Confirmar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReceivableForm({ open, r, onOpenChange }: { open: boolean; r?: Receivable; onOpenChange: (v: boolean) => void }) {
  const { data: clients } = useClients();
  const { data: jobs } = useJobs();
  const { data: quotes } = useList<Quote>("quotes");
  const [f, setF] = useState<ReceivableIn>(EMPTY);
  const act = useAction();
  useEffect(() => { if (open) { if (r) { const { id: _i, ...rest } = r; setF(rest); } else setF({ ...EMPTY, issue_date: todayLocal(), due_date: todayLocal() }); } }, [open, r]);
  const save = () => {
    if (!f.description.trim() || !f.amount || !f.due_date) { toast.error("Preencha descrição, valor e vencimento."); return; }
    act.mutate(() => (r ? apiPut(`/receivables/${r.id}`, f) : apiPost("/receivables", f)), { onSuccess: () => { toast.success("Cobrança salva"); onOpenChange(false); } });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-panel border-line max-h-[92vh] overflow-y-auto sm:max-w-xl" data-testid="receivable-form-dialog">
        <DialogHeader><DialogTitle className="font-heading text-xl">{r ? "Editar cobrança" : "Nova conta a receber"}</DialogTitle></DialogHeader>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Cliente" className="sm:col-span-2"><NSelect testid="receivable-form-client" value={f.client_id} onChange={(v) => setF({ ...f, client_id: v })} placeholder="Selecione" options={(clients ?? []).map((c) => ({ value: c.id, label: c.name }))} /></Field>
          <Field label="Descrição" className="sm:col-span-2"><TInput data-testid="receivable-form-description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ex.: Medição 2 - instalação elétrica" /></Field>
          <Field label="Obra"><NSelect testid="receivable-form-job" value={f.job_id ?? ""} onChange={(v) => setF({ ...f, job_id: v || null })} placeholder="Nenhuma" options={(jobs ?? []).map((j) => ({ value: j.id, label: j.title }))} /></Field>
          <Field label="Orçamento"><NSelect testid="receivable-form-quote" value={f.quote_id ?? ""} onChange={(v) => setF({ ...f, quote_id: v || null })} placeholder="Nenhum" options={(quotes ?? []).map((q) => ({ value: q.id, label: `${q.number} - ${q.title}` }))} /></Field>
          <Field label="Valor (R$)"><TInput type="number" inputMode="decimal" data-testid="receivable-form-amount" value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} /></Field>
          <Field label="Forma de pagamento"><NSelect testid="receivable-form-method" value={f.method} onChange={(v) => setF({ ...f, method: v as ReceivableIn["method"] })} options={opts(PAY_METHODS)} /></Field>
          <Field label="Emissão"><TInput type="date" data-testid="receivable-form-issue" value={f.issue_date} onChange={(e) => setF({ ...f, issue_date: e.target.value })} /></Field>
          <Field label="Vencimento"><TInput type="date" data-testid="receivable-form-due" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="h-12 font-bold" onClick={save} disabled={act.isPending} data-testid="receivable-form-submit">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
