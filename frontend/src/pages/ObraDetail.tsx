import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Camera, CheckCircle2, Clock, MapPin, Pencil, Play, Plus, Receipt, Share2, ShoppingCart, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Chips, Empty, Field, Kpi, NSelect, Panel, Pill, Progress, SectionTitle, TInput } from "@/components/common";
import { JobFormDialog } from "@/components/JobFormDialog";
import { MovementDialog } from "@/components/MovementDialog";
import { useQuick } from "@/components/quick/QuickContext";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { PHOTO_STAGES, STAGE_LABEL, brl, dateBR, dateTimeBR, durationLabel, lookup, num, useAction, useClients, useList, useMaterials } from "@/lib/format";
import type { Expense, Job, JobCost, JobMaterialRow, JobStatus, MovementType, Payable, Photo, Receivable } from "@/lib/types";

const TABS = [{ value: "resumo", label: "Resumo" }, { value: "materiais", label: "Materiais" }, { value: "fotos", label: "Fotos" }, { value: "custos", label: "Custos" }];

export default function ObraDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get("tab") ?? "resumo";
  const quick = useQuick();
  const act = useAction();
  const { data: job, isError } = useQuery({ queryKey: ["jobs", id], queryFn: () => apiGet<Job>(`/jobs/${id}`) });
  const { data: clients } = useClients();
  const { data: costs } = useList<JobCost>("job-costs");
  const [edit, setEdit] = useState(false);
  const cost = costs?.find((c) => c.job_id === id);
  const client = lookup(clients)[job?.client_id ?? ""];

  if (isError) return <Empty text="Obra não encontrada." testid="obra-not-found" />;
  if (!job) return <div className="text-muted-foreground">Carregando...</div>;

  const setStatus = (status: JobStatus) => act.mutate(() => apiPut(`/jobs/${id}`, { ...job, status }), { onSuccess: () => toast.success(`Status: ${status}`) });

  return (
    <div className="flex flex-col gap-4">
      <Link to="/obras" className="text-sm text-muted-foreground flex items-center gap-1 w-fit hover:text-amber" data-testid="obra-back-link"><ArrowLeft className="size-4" /> Obras</Link>
      <div className="flex flex-wrap items-start justify-between gap-3 animate-rise">
        <div>
          <div className="flex gap-2 mb-2"><Pill s={job.category} /><Pill s={job.status} testid="obra-status-badge" /></div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold tracking-tight" data-testid="page-title">{job.title}</h1>
          <p className="text-sm text-muted-foreground">{client?.name ?? "Sem cliente"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {job.status === "Agendado" && <Button className="h-12 font-bold" onClick={() => setStatus("Em Execução")} data-testid="obra-start-btn"><Play className="size-4" /> Iniciar execução</Button>}
          {job.status === "Em Execução" && <Button className="h-12 font-bold bg-emerald-ind hover:bg-emerald-ind/90 text-black" onClick={() => setStatus("Concluído")} data-testid="obra-finish-btn"><CheckCircle2 className="size-4" /> Concluir</Button>}
          <Button variant="outline" className="h-12" onClick={() => setEdit(true)} data-testid="obra-edit-btn"><Pencil className="size-4" /> Editar</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 md:hidden">
        <button type="button" onClick={() => quick.openExpense(id)} data-testid="obra-quick-expense" className="h-14 rounded-2xl bg-amber text-black font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform duration-100"><Receipt className="size-5" /> + Gasto</button>
        <button type="button" onClick={() => quick.openPhoto(id)} data-testid="obra-quick-photo" className="h-14 rounded-2xl border border-line bg-panel font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform duration-100"><Camera className="size-5" /> + Foto</button>
      </div>
      <Chips testid="obra-tabs" value={tab} onChange={(v) => setSp({ tab: v }, { replace: true })} options={TABS} />

      {tab === "resumo" && <Resumo job={job} cost={cost} onDelete={() => { if (confirm("Excluir esta obra, fotos e lista de materiais?")) act.mutate(() => apiDelete(`/jobs/${id}`), { onSuccess: () => { toast.success("Obra excluída"); nav("/obras"); } }); }} />}
      {tab === "materiais" && <Materiais jobId={id} />}
      {tab === "fotos" && <Fotos job={job} />}
      {tab === "custos" && <Custos jobId={id} cost={cost} />}
      <JobFormDialog open={edit} onOpenChange={setEdit} job={job} />
    </div>
  );
}

function Resumo({ job, cost, onDelete }: { job: Job; cost?: JobCost; onDelete: () => void }) {
  const { data: recs } = useList<Receivable>("receivables");
  const mine = (recs ?? []).filter((r) => r.job_id === job.id);
  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <Panel className="lg:col-span-2 flex flex-col gap-3" data-testid="obra-summary">
        <SectionTitle>Agendamento e execução</SectionTitle>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <Info icon={<Clock className="size-4" />} label="Início" value={dateTimeBR(job.start)} />
          <Info icon={<Clock className="size-4" />} label="Término previsto" value={dateTimeBR(job.end)} />
          <Info icon={<Clock className="size-4" />} label="Tempo de execução" value={durationLabel(job.duration_hours)} testid="obra-duration" />
          <Info icon={<Users className="size-4" />} label="Equipe / técnico" value={job.team || "—"} />
          <Info icon={<MapPin className="size-4" />} label="Endereço" value={job.address || "—"} className="sm:col-span-2" />
        </div>
        {job.address && <a className="text-sm text-amber w-fit" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address)}`} data-testid="obra-maps-link">Abrir no mapa →</a>}
        {job.notes && <p className="text-sm text-muted-foreground whitespace-pre-line border-t border-line pt-3">{job.notes}</p>}
        {job.quote_id && <Link to={`/orcamentos/${job.quote_id}`} className="text-sm text-amber w-fit" data-testid="obra-quote-link">Ver orçamento de origem →</Link>}
        <button type="button" onClick={onDelete} className="text-sm text-[#FF7B72] flex items-center gap-1 w-fit mt-2" data-testid="obra-delete-btn"><Trash2 className="size-4" /> Excluir obra</button>
      </Panel>
      <div className="flex flex-col gap-4">
        {cost && (
          <Panel data-testid="obra-cost-overview">
            <SectionTitle>Orçado x Real</SectionTitle>
            <div className="font-mono text-2xl font-bold">{brl(cost.total)}</div>
            <div className="text-xs text-muted-foreground mb-2">de {brl(cost.budget)} orçado</div>
            <Progress value={cost.budget ? (cost.total / cost.budget) * 100 : 0} tone={cost.total > cost.budget ? "bad" : "good"} />
            <div className={`mt-2 font-semibold text-sm ${cost.profit >= 0 ? "text-[#3FB950]" : "text-[#FF7B72]"}`} data-testid="obra-profit">Lucro {brl(cost.profit)} · margem {cost.margin.toLocaleString("pt-BR")}%</div>
          </Panel>
        )}
        <Panel data-testid="obra-receivables">
          <SectionTitle>Recebimentos</SectionTitle>
          {mine.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <div className="min-w-0"><div className="truncate">{r.description}</div><div className="text-xs text-muted-foreground">Vence {dateBR(r.due_date)}</div></div>
              <div className="text-right shrink-0"><div className="font-mono">{brl(r.amount)}</div><Pill s={r.status} /></div>
            </div>
          ))}
          {!mine.length && <Empty text="Sem parcelas vinculadas." />}
        </Panel>
      </div>
    </div>
  );
}

function Info({ icon, label, value, className, testid }: { icon: React.ReactNode; label: string; value: string; className?: string; testid?: string }) {
  return (
    <div className={`rounded-xl bg-background border border-line p-3 ${className ?? ""}`}>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">{icon}{label}</div>
      <div className="mt-1 font-semibold" data-testid={testid}>{value}</div>
    </div>
  );
}

function Materiais({ jobId }: { jobId: string }) {
  const { data: rows } = useList<JobMaterialRow>(`job-materials-${jobId}`, `/jobs/${jobId}/materials`);
  const { data: mats } = useMaterials();
  const act = useAction();
  const [mv, setMv] = useState<{ open: boolean; material?: string; type?: MovementType }>({ open: false });
  const [add, setAdd] = useState({ material: "", qty: "" });
  const shortage = (rows ?? []).filter((r) => r.shortage > 0).length;

  const addItem = () => {
    const q = parseFloat(add.qty.replace(",", "."));
    if (!add.material || !q) { toast.error("Selecione o material e a quantidade."); return; }
    act.mutate(() => apiPost("/job-materials", { job_id: jobId, material_id: add.material, required: q }), { onSuccess: () => { toast.success("Material adicionado à lista"); setAdd({ material: "", qty: "" }); } });
  };

  return (
    <div className="flex flex-col gap-4">
      {shortage > 0 && (
        <div className="rounded-2xl border border-[#F85149]/40 bg-[#3C1014] p-4 flex items-center gap-3 text-[#FFA198]" data-testid="obra-shortage-alert">
          <AlertTriangle className="size-5 shrink-0" /> {shortage} item(ns) com falta de estoque para esta obra. Gere a compra em Contas a Pagar.
        </div>
      )}
      <Panel>
        <SectionTitle>Adicionar à lista de materiais</SectionTitle>
        <div className="flex flex-col sm:flex-row gap-2">
          <NSelect testid="obra-material-add-select" value={add.material} onChange={(v) => setAdd({ ...add, material: v })} placeholder="Selecione o material" options={(mats ?? []).map((m) => ({ value: m.id, label: `${m.name} (${num(m.stock)} ${m.unit})` }))} />
          <TInput data-testid="obra-material-add-qty" inputMode="decimal" placeholder="Qtd. necessária" value={add.qty} onChange={(e) => setAdd({ ...add, qty: e.target.value })} className="sm:max-w-[160px]" />
          <Button className="h-12 font-bold" onClick={addItem} data-testid="obra-material-add-btn"><Plus className="size-4" /> Adicionar</Button>
        </div>
      </Panel>
      <div className="flex flex-col gap-2" data-testid="obra-materials-list">
        {(rows ?? []).map((r) => (
          <div key={r.id} className={`rounded-2xl border bg-panel p-4 ${r.shortage > 0 ? "border-[#F85149]/50" : "border-line"}`} data-testid={`obra-material-row-${r.id}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="font-semibold">{r.name}</div><div className="text-xs text-muted-foreground font-mono">{r.sku} · {brl(r.unit_cost)}/{r.unit}</div></div>
              {r.shortage > 0 ? <span className="rounded-full bg-[#3C1014] text-[#FFA198] text-[11px] font-bold px-2.5 py-0.5 whitespace-nowrap" data-testid={`obra-material-shortage-${r.id}`}>Falta {num(r.shortage)} {r.unit}</span>
                : r.pending === 0 ? <Pill s="Concluído" /> : null}
            </div>
            <div className="grid grid-cols-4 gap-2 mt-3 text-center">
              {[["Necessário", r.required], ["Reservado", r.reserved], ["Consumido", r.consumed], ["Em estoque", r.stock]].map(([l, v]) => (
                <div key={l as string} className="rounded-lg bg-background py-2"><div className="font-mono font-bold">{num(v as number)}</div><div className="text-[10px] uppercase text-muted-foreground">{l}</div></div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              <Button size="sm" variant="outline" className="h-10" onClick={() => setMv({ open: true, material: r.material_id, type: "Alocado" })} data-testid={`obra-material-reserve-${r.id}`}>Reservar</Button>
              <Button size="sm" variant="outline" className="h-10" onClick={() => setMv({ open: true, material: r.material_id, type: "Consumido" })} data-testid={`obra-material-consume-${r.id}`}>Consumir</Button>
              <Button size="sm" variant="outline" className="h-10" onClick={() => setMv({ open: true, material: r.material_id, type: "Devolução" })} data-testid={`obra-material-return-${r.id}`}>Devolver</Button>
              {r.shortage > 0 && <Button size="sm" className="h-10 font-bold" onClick={() => act.mutate(() => apiPost(`/job-materials/${r.id}/purchase`), { onSuccess: () => toast.success("Compra lançada em Contas a Pagar") })} data-testid={`obra-material-purchase-${r.id}`}><ShoppingCart className="size-4" /> Comprar falta</Button>}
              <Button size="sm" variant="ghost" className="h-10 text-[#FF7B72] ml-auto" onClick={() => act.mutate(() => apiDelete(`/job-materials/${r.id}`), { onSuccess: () => toast.success("Item removido") })} data-testid={`obra-material-remove-${r.id}`}><Trash2 className="size-4" /></Button>
            </div>
          </div>
        ))}
        {rows && !rows.length && <Empty text="Nenhum material na lista desta obra." testid="obra-materials-empty" />}
      </div>
      <MovementDialog open={mv.open} onOpenChange={(v) => setMv({ ...mv, open: v })} materialId={mv.material} jobId={jobId} type={mv.type} />
    </div>
  );
}

function Fotos({ job }: { job: Job }) {
  const quick = useQuick();
  const act = useAction();
  const [stage, setStage] = useState("");
  const { data: photos } = useList<Photo>(`photos-${job.id}`, `/photos?job_id=${job.id}`);
  const [view, setView] = useState<Photo | null>(null);
  const list = (photos ?? []).filter((p) => !stage || p.stage === stage);
  const share = async () => {
    const url = `${window.location.origin}/obras/${job.id}?tab=fotos`;
    if (navigator.share) { try { await navigator.share({ title: `Fotos — ${job.title}`, text: `Galeria de progresso: ${job.title}`, url }); } catch { /* cancelado */ } }
    else { await navigator.clipboard.writeText(url); toast.success("Link da galeria copiado"); }
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 flex-wrap">
        <Button className="h-12 font-bold" onClick={() => quick.openPhoto(job.id)} data-testid="obra-photos-add-btn"><Camera className="size-4" /> Adicionar foto</Button>
        <Button variant="outline" className="h-12" onClick={share} data-testid="obra-photos-share-btn"><Share2 className="size-4" /> Compartilhar galeria</Button>
      </div>
      <Chips testid="obra-photos-stage-filter" value={stage} onChange={setStage} options={[{ value: "", label: "Todas" }, ...PHOTO_STAGES.map((s) => ({ value: s, label: STAGE_LABEL[s] }))]} />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2" data-testid="obra-photos-grid">
        {list.map((p) => (
          <button key={p.id} type="button" onClick={() => setView(p)} className="relative aspect-square rounded-xl overflow-hidden group text-left" data-testid={`obra-photo-${p.id}`}>
            <img src={p.image} alt={p.caption} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2"><Pill s={p.stage} /><div className="text-[11px] mt-1 truncate">{p.caption || dateTimeBR(p.taken_at)}</div></div>
          </button>
        ))}
      </div>
      {photos && !list.length && <Empty text="Nenhuma foto nesta etapa." testid="obra-photos-empty" />}
      <Dialog open={!!view} onOpenChange={(v) => !v && setView(null)}>
        <DialogContent className="bg-panel border-line sm:max-w-3xl" data-testid="photo-lightbox">
          {view && (<>
            <DialogHeader><DialogTitle className="font-heading pr-6">{view.caption || STAGE_LABEL[view.stage]}</DialogTitle></DialogHeader>
            <img src={view.image} alt={view.caption} className="w-full max-h-[65vh] object-contain rounded-xl bg-black" />
            <div className="flex items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2"><Pill s={view.stage} /><span className="text-muted-foreground">{dateTimeBR(view.taken_at)}</span></div>
              <Button variant="ghost" className="text-[#FF7B72]" onClick={() => act.mutate(() => apiDelete(`/photos/${view.id}`), { onSuccess: () => { toast.success("Foto excluída"); setView(null); } })} data-testid="photo-delete-btn"><Trash2 className="size-4" /> Excluir</Button>
            </div>
          </>)}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Custos({ jobId, cost }: { jobId: string; cost?: JobCost }) {
  const { data: exps } = useList<Expense>("expenses");
  const { data: pays } = useList<Payable>("payables");
  const [labor, setLabor] = useState("");
  const act = useAction();
  const { data: job } = useQuery({ queryKey: ["jobs", jobId], queryFn: () => apiGet<Job>(`/jobs/${jobId}`) });
  const myExp = (exps ?? []).filter((e) => e.job_id === jobId);
  const myPay = (pays ?? []).filter((p) => p.job_id === jobId);
  return (
    <div className="flex flex-col gap-4">
      {cost && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="obra-costs-breakdown">
          <Kpi testid="obra-cost-materials" label="Materiais (alocados + consumidos)" value={brl(cost.materials)} />
          <Kpi testid="obra-cost-labor" label="Mão de obra" value={brl(cost.labor)} />
          <Kpi testid="obra-cost-expenses" label="Gastos adicionais" value={brl(cost.expenses)} tone="amber" />
          <Kpi testid="obra-cost-payables" label="Contas vinculadas" value={brl(cost.payables)} />
          <Kpi testid="obra-cost-total" label="Custo real total" value={brl(cost.total)} tone="bad" />
          <Kpi testid="obra-cost-budget" label="Valor orçado" value={brl(cost.budget)} />
          <Kpi testid="obra-cost-profit" label="Lucro" value={brl(cost.profit)} tone={cost.profit >= 0 ? "good" : "bad"} />
          <Kpi testid="obra-cost-margin" label="Margem" value={`${cost.margin.toLocaleString("pt-BR")}%`} tone={cost.margin >= 0 ? "good" : "bad"} />
        </div>
      )}
      {job && (
        <Panel>
          <SectionTitle>Atualizar custo de mão de obra</SectionTitle>
          <div className="flex gap-2">
            <Field label="" className="flex-1"><TInput data-testid="obra-labor-input" inputMode="decimal" placeholder={String(job.labor_cost)} value={labor} onChange={(e) => setLabor(e.target.value)} /></Field>
            <Button className="h-12 font-bold" data-testid="obra-labor-save" onClick={() => { const v = parseFloat(labor.replace(",", ".")); if (isNaN(v)) return; act.mutate(() => apiPut(`/jobs/${jobId}`, { ...job, labor_cost: v }), { onSuccess: () => { toast.success("Mão de obra atualizada"); setLabor(""); } }); }}>Salvar</Button>
          </div>
        </Panel>
      )}
      <div className="grid lg:grid-cols-2 gap-4">
        <Panel data-testid="obra-costs-expenses">
          <SectionTitle>Gastos adicionais da obra</SectionTitle>
          {myExp.map((e) => (
            <div key={e.id} className="flex justify-between gap-2 py-1.5 text-sm border-b border-line last:border-0">
              <div className="min-w-0"><div className="truncate">{e.description}</div><div className="text-xs text-muted-foreground">{dateTimeBR(e.date)} · {e.category}</div></div>
              <span className="font-mono shrink-0">{brl(e.amount)}</span>
            </div>
          ))}
          {!myExp.length && <Empty text="Sem gastos adicionais." />}
        </Panel>
        <Panel data-testid="obra-costs-payables">
          <SectionTitle>Contas a pagar vinculadas</SectionTitle>
          {myPay.map((p) => (
            <div key={p.id} className="flex justify-between gap-2 py-1.5 text-sm border-b border-line last:border-0">
              <div className="min-w-0"><div className="truncate">{p.description}</div><div className="text-xs text-muted-foreground">Vence {dateBR(p.due_date)}{p.stock_applied ? " · entrou no estoque" : ""}</div></div>
              <div className="text-right shrink-0"><div className="font-mono">{brl(p.amount)}</div><Pill s={p.status} /></div>
            </div>
          ))}
          {!myPay.length && <Empty text="Sem contas vinculadas." />}
        </Panel>
      </div>
    </div>
  );
}
