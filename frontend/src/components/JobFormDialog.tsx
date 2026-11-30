import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Chips, Field, NSelect, TArea, TInput, VoiceButton, opts } from "@/components/common";
import { apiPost, apiPut } from "@/lib/api";
import { JOB_STATUSES, addHours, nowLocal, useAction, useClients, useJobs } from "@/lib/format";
import type { Job, JobIn } from "@/lib/types";

const EMPTY: JobIn = {
  title: "", client_id: "", quote_id: null, category: "Elétrica", start: "", duration_hours: 8, end: "", team: "", address: "",
  status: "Agendado", budget: 0, labor_cost: 0, notes: "",
};
const DURATIONS = [["2", "2h"], ["4", "4h"], ["8", "8h"], ["24", "1 dia"], ["48", "2 dias"], ["120", "5 dias"]];

export function JobFormDialog({ open, onOpenChange, job, onSaved }: { open: boolean; onOpenChange: (v: boolean) => void; job?: Job; onSaved?: (j: Job) => void }) {
  const { data: clients } = useClients();
  const { data: jobs } = useJobs();
  const teams = useMemo(() => [...new Set((jobs ?? []).map((j) => j.team).filter(Boolean))], [jobs]);
  const [f, setF] = useState<JobIn>(EMPTY);
  const act = useAction();

  useEffect(() => {
    if (!open) return;
    if (job) { const { id: _i, created_at: _c, ...rest } = job; setF(rest); }
    else { const s = nowLocal().slice(0, 11) + "08:00"; setF({ ...EMPTY, start: s, end: addHours(s, 8) }); }
  }, [open, job]);

  const set = <K extends keyof JobIn>(k: K, v: JobIn[K]) => setF((p) => {
    const n = { ...p, [k]: v };
    if (k === "start" || k === "duration_hours") n.end = addHours(n.start, n.duration_hours);
    if (k === "client_id" && !p.address) n.address = clients?.find((c) => c.id === v)?.address ?? "";
    return n;
  });

  const save = () => {
    if (!f.title.trim()) { toast.error("Informe o título da obra."); return; }
    act.mutate(() => (job ? apiPut<Job>(`/jobs/${job.id}`, f) : apiPost<Job>("/jobs", f)), {
      onSuccess: (r) => { toast.success(job ? "Obra atualizada" : "Obra criada"); onOpenChange(false); onSaved?.(r as Job); },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-panel border-line max-h-[92vh] overflow-y-auto sm:max-w-2xl" data-testid="job-form-dialog">
        <DialogHeader><DialogTitle className="font-heading text-xl">{job ? "Editar obra / serviço" : "Nova obra / serviço"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título" className="sm:col-span-2"><TInput data-testid="job-form-title" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Ex.: Instalação elétrica sala comercial" /></Field>
          <Field label="Cliente"><NSelect testid="job-form-client" value={f.client_id} onChange={(v) => set("client_id", v)} placeholder="Selecione" options={(clients ?? []).map((c) => ({ value: c.id, label: c.name }))} /></Field>
          <Field label="Tipo de serviço"><Chips testid="job-form-category" value={f.category} onChange={(v) => set("category", v as JobIn["category"])} options={opts(["Civil", "Elétrica", "Misto"])} /></Field>
          <Field label="Início (data e hora)"><TInput type="datetime-local" data-testid="job-form-start" value={f.start} onChange={(e) => set("start", e.target.value)} /></Field>
          <Field label="Tempo de execução (horas)">
            <TInput type="number" inputMode="decimal" min={0} data-testid="job-form-duration" value={f.duration_hours} onChange={(e) => set("duration_hours", Number(e.target.value))} />
          </Field>
          <div className="sm:col-span-2"><Chips testid="job-form-duration-quick" value={String(f.duration_hours)} onChange={(v) => set("duration_hours", Number(v))} options={DURATIONS.map(([v, l]) => ({ value: v, label: l }))} /></div>
          <Field label="Término previsto"><TInput type="datetime-local" data-testid="job-form-end" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
          <Field label="Status"><NSelect testid="job-form-status" value={f.status} onChange={(v) => set("status", v as JobIn["status"])} options={opts(JOB_STATUSES)} /></Field>
          <Field label="Equipe / técnico">
            <TInput list="teams-list" data-testid="job-form-team" value={f.team} onChange={(e) => set("team", e.target.value)} placeholder="Ex.: Equipe Elétrica A" />
            <datalist id="teams-list">{teams.map((t) => <option key={t} value={t} />)}</datalist>
          </Field>
          <Field label="Endereço"><TInput data-testid="job-form-address" value={f.address} onChange={(e) => set("address", e.target.value)} /></Field>
          <Field label="Valor orçado (R$)"><TInput type="number" inputMode="decimal" data-testid="job-form-budget" value={f.budget} onChange={(e) => set("budget", Number(e.target.value))} /></Field>
          <Field label="Custo de mão de obra (R$)"><TInput type="number" inputMode="decimal" data-testid="job-form-labor" value={f.labor_cost} onChange={(e) => set("labor_cost", Number(e.target.value))} /></Field>
          <Field label="Observações" className="sm:col-span-2">
            <div className="flex gap-2"><TArea data-testid="job-form-notes" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
              <VoiceButton testid="job-form-voice" onText={(t) => set("notes", (f.notes + " " + t).trim())} /></div>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={() => onOpenChange(false)} data-testid="job-form-cancel">Cancelar</Button>
          <Button className="h-12 font-bold" onClick={save} disabled={act.isPending} data-testid="job-form-submit">Salvar obra</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
