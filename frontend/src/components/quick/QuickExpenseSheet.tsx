import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Chips, Field, TInput, VoiceButton } from "@/components/common";
import { getActiveJob, setActiveJob } from "@/components/quick/QuickContext";
import { EXPENSE_CATEGORIES, errMsg, nowLocal, useJobs } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { postOrQueue } from "@/lib/offline";
import { queryClient } from "@/lib/queryClient";
import type { ExpenseIn, Job } from "@/lib/types";

export function useActiveJobs() {
  const { data } = useJobs();
  return useMemo(() => {
    const list = (data ?? []).filter((j) => j.status === "Em Execução" || j.status === "Agendado");
    return list.sort((a, b) => (a.status === "Em Execução" ? -1 : 0) - (b.status === "Em Execução" ? -1 : 0));
  }, [data]);
}

export function defaultJob(jobs: Job[], preferred?: string) {
  const saved = preferred || getActiveJob();
  return jobs.find((j) => j.id === saved)?.id ?? jobs[0]?.id ?? "";
}

export function JobPicker({ jobs, value, onChange, testid, allowGeneral }: {
  jobs: Job[]; value: string; onChange: (v: string) => void; testid: string; allowGeneral?: boolean;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 w-full max-w-full min-w-0 [scrollbar-width:none]" data-testid={testid}>
      {allowGeneral && (
        <button type="button" onClick={() => onChange("")} data-testid={`${testid}-geral`}
          className={`shrink-0 rounded-xl border px-3 py-2 text-left text-sm min-h-[52px] transition-colors duration-150 ${value === "" ? "border-amber bg-amber/10" : "border-line bg-subtle"}`}>
          <div className="font-semibold">Despesa geral</div><div className="text-xs text-muted-foreground">Sem obra</div>
        </button>
      )}
      {jobs.map((j) => (
        <button key={j.id} type="button" onClick={() => onChange(j.id)} data-testid={`${testid}-${j.id}`}
          className={`shrink-0 max-w-[220px] rounded-xl border px-3 py-2 text-left text-sm min-h-[52px] transition-colors duration-150 ${value === j.id ? "border-amber bg-amber/10" : "border-line bg-subtle"}`}>
          <div className="font-semibold truncate">{j.title}</div>
          <div className="text-xs text-muted-foreground">{j.status} · {j.category}</div>
        </button>
      ))}
    </div>
  );
}

export function QuickExpenseSheet({ open, onOpenChange, jobId }: { open: boolean; onOpenChange: (v: boolean) => void; jobId?: string }) {
  const jobs = useActiveJobs();
  const [f, setF] = useState<ExpenseIn>({ date: nowLocal(), description: "", category: "Material Urgente", amount: 0, job_id: null, receipt: "", note: "" });
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setF({ date: nowLocal(), description: "", category: "Material Urgente", amount: 0, job_id: defaultJob(jobs, jobId) || null, receipt: "", note: "" });
      setAmount("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, jobId]);
  useEffect(() => { if (open && f.job_id === null && jobs.length && !jobId) setF((p) => ({ ...p, job_id: defaultJob(jobs) || null })); }, [jobs, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    const value = parseFloat(amount.replace(",", "."));
    if (!value || value <= 0) { toast.error("Informe o valor do gasto."); return; }
    setBusy(true);
    try {
      const body = { ...f, amount: value, description: f.description || f.category };
      const r = await postOrQueue("/expenses", body, `Gasto ${f.category}`);
      if (f.job_id) setActiveJob(f.job_id);
      toast.success(r === "sent" ? "Gasto registrado!" : "Sem conexão — gasto salvo no aparelho e será enviado depois.");
      queryClient.invalidateQueries();
      onOpenChange(false);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl border-line bg-panel p-0 md:max-w-xl md:mx-auto" data-testid="quick-expense-sheet">
        <SheetHeader className="px-5 pt-5 pb-0">
          <SheetTitle className="font-heading text-xl">Registro Rápido de Gasto Adicional</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-4 p-5 pb-8">
          <Field label="Valor (R$)">
            <div className="flex items-center rounded-2xl border border-line bg-background px-4 focus-within:border-amber">
              <span className="font-mono text-2xl text-muted-foreground">R$</span>
              <input data-testid="quick-expense-amount" autoFocus inputMode="decimal" placeholder="0,00" value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                className="h-16 w-full bg-transparent px-3 font-mono text-3xl font-bold outline-none" />
            </div>
          </Field>
          <Field label="Categoria">
            <Chips testid="quick-expense-category" value={f.category} onChange={(v) => setF({ ...f, category: v })}
              options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Obra">
            <JobPicker testid="quick-expense-job" jobs={jobs} value={f.job_id ?? ""} onChange={(v) => setF({ ...f, job_id: v || null })} allowGeneral />
          </Field>
          <Field label="Descrição (opcional)">
            <div className="flex gap-2">
              <TInput data-testid="quick-expense-description" value={f.description} placeholder="Ex.: terminais na loja do bairro"
                onChange={(e) => setF({ ...f, description: e.target.value })} />
              <VoiceButton testid="quick-expense-voice" onText={(t) => setF((p) => ({ ...p, description: (p.description + " " + t).trim() }))} />
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Data e hora">
              <TInput type="datetime-local" data-testid="quick-expense-date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </Field>
            <Field label="Comprovante">
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" data-testid="quick-expense-receipt-input"
                onChange={async (e) => { const file = e.target.files?.[0]; if (file) setF({ ...f, receipt: await compressImage(file, 1024, 0.6) }); }} />
              {f.receipt ? (
                <div className="relative h-12">
                  <img src={f.receipt} alt="Comprovante" className="h-12 w-full rounded-xl object-cover" />
                  <button type="button" onClick={() => setF({ ...f, receipt: "" })} className="absolute -top-2 -right-2 rounded-full bg-black p-1" aria-label="Remover"><X className="size-3" /></button>
                </div>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} data-testid="quick-expense-receipt-btn"
                  className="h-12 rounded-xl border border-dashed border-line flex items-center justify-center gap-2 text-sm hover:border-amber transition-colors duration-150">
                  <Camera className="size-4" /> Foto
                </button>
              )}
            </Field>
          </div>
          <button type="button" onClick={save} disabled={busy} data-testid="quick-expense-submit-btn"
            className="h-14 rounded-2xl bg-amber text-black font-bold text-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100 disabled:opacity-60">
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />} Salvar gasto
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
