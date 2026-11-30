import { useState } from "react";
import { Image as ImageIcon, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Chips, Empty, Kpi, NSelect, PageHeader, Panel, SectionTitle } from "@/components/common";
import { useQuick } from "@/components/quick/QuickContext";
import { apiDelete } from "@/lib/api";
import { EXPENSE_CATEGORIES, brl, dateTimeBR, lookup, useAction, useJobs, useList } from "@/lib/format";
import type { Expense } from "@/lib/types";

export default function Gastos() {
  const quick = useQuick();
  const act = useAction();
  const { data: exps } = useList<Expense>("expenses");
  const { data: jobs } = useJobs();
  const jmap = lookup(jobs);
  const [cat, setCat] = useState("");
  const [job, setJob] = useState("");
  const [receipt, setReceipt] = useState("");
  const list = (exps ?? []).filter((e) => (!cat || e.category === cat) && (!job || (job === "geral" ? !e.job_id : e.job_id === job)));
  const total = list.reduce((s, e) => s + e.amount, 0);
  const byCat = EXPENSE_CATEGORIES.map((c) => ({ c, v: list.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const month = new Date().toISOString().slice(0, 7);

  return (
    <div>
      <PageHeader title="Gastos Adicionais" subtitle="Despesas extras e não orçadas registradas em campo"
        actions={<Button className="h-12 font-bold" onClick={() => quick.openExpense()} data-testid="expenses-new-btn"><Plus className="size-4" /> Gasto Rápido</Button>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Kpi testid="expenses-total" label="Total filtrado" value={brl(total)} tone="amber" />
        <Kpi testid="expenses-month" label="Este mês" value={brl((exps ?? []).filter((e) => e.date.slice(0, 7) === month).reduce((s, e) => s + e.amount, 0))} />
        <Kpi testid="expenses-linked" label="Vinculados a obras" value={brl(list.filter((e) => e.job_id).reduce((s, e) => s + e.amount, 0))} />
        <Kpi testid="expenses-general" label="Despesas gerais" value={brl(list.filter((e) => !e.job_id).reduce((s, e) => s + e.amount, 0))} />
      </div>
      <div className="flex flex-col gap-3 mb-4">
        <Chips testid="expenses-filter-category" value={cat} onChange={setCat} options={[{ value: "", label: "Todas" }, ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))]} />
        <NSelect testid="expenses-filter-job" value={job} onChange={setJob} placeholder="Todas as obras" options={[{ value: "geral", label: "Despesa geral (sem obra)" }, ...(jobs ?? []).map((j) => ({ value: j.id, label: j.title }))]} className="sm:max-w-sm" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 flex flex-col gap-2" data-testid="expenses-list">
          {list.map((e) => (
            <div key={e.id} className="rounded-2xl border border-line bg-panel p-4 flex items-center gap-3 animate-rise" data-testid={`expense-row-${e.id}`}>
              {e.receipt ? (
                <button type="button" onClick={() => setReceipt(e.receipt)} className="h-12 w-12 shrink-0 rounded-xl overflow-hidden" data-testid={`expense-receipt-${e.id}`}><img src={e.receipt} alt="Comprovante" className="h-full w-full object-cover" /></button>
              ) : <div className="h-12 w-12 shrink-0 rounded-xl bg-subtle grid place-items-center text-muted-foreground"><ImageIcon className="size-5" /></div>}
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{e.description}</div>
                <div className="text-xs text-muted-foreground truncate">{dateTimeBR(e.date)} · {e.category} · {e.job_id ? jmap[e.job_id]?.title ?? "Obra" : "Despesa geral"}</div>
              </div>
              <span className="font-mono font-bold text-amber shrink-0">{brl(e.amount)}</span>
              <button type="button" onClick={() => confirm("Excluir este gasto?") && act.mutate(() => apiDelete(`/expenses/${e.id}`), { onSuccess: () => toast.success("Gasto excluído") })} className="h-10 w-10 grid place-items-center rounded-xl text-[#FF7B72] hover:bg-subtle shrink-0" data-testid={`expense-delete-${e.id}`} aria-label="Excluir"><Trash2 className="size-4" /></button>
            </div>
          ))}
          {exps && !list.length && <Empty text="Nenhum gasto encontrado." testid="expenses-empty" />}
        </div>
        <Panel data-testid="expenses-by-category">
          <SectionTitle>Por categoria</SectionTitle>
          {byCat.map(({ c, v }) => (
            <div key={c} className="mb-3">
              <div className="flex justify-between text-sm mb-1"><span>{c}</span><span className="font-mono">{brl(v)}</span></div>
              <div className="h-2 rounded-full bg-subtle overflow-hidden"><div className="h-full bg-amber rounded-full" style={{ width: `${total ? (v / total) * 100 : 0}%` }} /></div>
            </div>
          ))}
          {!byCat.length && <Empty text="Sem dados." />}
        </Panel>
      </div>
      <Dialog open={!!receipt} onOpenChange={(v) => !v && setReceipt("")}>
        <DialogContent className="bg-panel border-line" data-testid="receipt-dialog">
          <DialogHeader><DialogTitle>Comprovante</DialogTitle></DialogHeader>
          <img src={receipt} alt="Comprovante" className="w-full max-h-[70vh] object-contain rounded-xl" />
        </DialogContent>
      </Dialog>
    </div>
  );
}
