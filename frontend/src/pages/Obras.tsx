import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, List, MapPin, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chips, Empty, NSelect, PageHeader, Panel, Pill, Progress, SearchBox, opts } from "@/components/common";
import { JobFormDialog } from "@/components/JobFormDialog";
import { ServiceCalendar } from "@/components/ServiceCalendar";
import { JOB_STATUSES, brl, dateTimeBR, durationLabel, lookup, useClients, useJobs, useList } from "@/lib/format";
import type { JobCost } from "@/lib/types";

export default function Obras() {
  const { data: jobs } = useJobs();
  const { data: clients } = useClients();
  const { data: costs } = useList<JobCost>("job-costs");
  const [view, setView] = useState("lista");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const cmap = lookup(clients);
  const costMap: Record<string, JobCost> = {};
  for (const c of costs ?? []) costMap[c.job_id] = c;

  const list = (jobs ?? [])
    .filter((j) => (!cat || j.category === cat) && (!status || j.status === status))
    .filter((j) => !q || `${j.title} ${cmap[j.client_id]?.name ?? ""} ${j.team} ${j.address}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.start || "").localeCompare(a.start || ""));

  return (
    <div>
      <PageHeader title="Obras e Serviços" subtitle="Agendamento, execução, fotos e custos por obra"
        actions={<Button className="h-12 font-bold" onClick={() => setOpen(true)} data-testid="obras-new-btn"><Plus className="size-4" /> Nova obra</Button>} />
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex gap-2">
          <SearchBox testid="obras-search" value={q} onChange={setQ} placeholder="Buscar obra, cliente, equipe..." />
          <div className="flex rounded-xl border border-line overflow-hidden shrink-0">
            <button type="button" onClick={() => setView("lista")} data-testid="obras-view-list" className={`h-12 w-12 grid place-items-center ${view === "lista" ? "bg-amber text-black" : "bg-subtle"}`} aria-label="Lista"><List className="size-5" /></button>
            <button type="button" onClick={() => setView("calendario")} data-testid="obras-view-calendar" className={`h-12 w-12 grid place-items-center ${view === "calendario" ? "bg-amber text-black" : "bg-subtle"}`} aria-label="Calendário"><CalendarDays className="size-5" /></button>
          </div>
        </div>
        {view === "lista" && (
          <div className="flex flex-col sm:flex-row gap-2">
            <Chips testid="obras-filter-category" value={cat} onChange={setCat} options={opts(["Civil", "Elétrica", "Misto"], "Todas")} />
            <NSelect testid="obras-filter-status" value={status} onChange={setStatus} placeholder="Todos os status" options={opts(JOB_STATUSES)} className="sm:max-w-[220px]" />
          </div>
        )}
      </div>

      {view === "calendario" ? (
        <Panel><ServiceCalendar jobs={jobs ?? []} clients={clients ?? []} testid="obras-calendar" /></Panel>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3" data-testid="obras-list">
          {list.map((j, i) => {
            const c = costMap[j.id];
            const pct = c && c.budget ? (c.total / c.budget) * 100 : 0;
            return (
              <Link key={j.id} to={`/obras/${j.id}`} data-testid={`obra-card-${j.id}`} style={{ animationDelay: `${i * 30}ms` }}
                className="animate-rise rounded-2xl border border-line bg-panel p-4 flex flex-col gap-3 hover:border-amber/50 active:scale-[0.99] transition-[border-color,transform] duration-150">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><div className="font-heading font-bold leading-snug">{j.title}</div><div className="text-sm text-muted-foreground truncate">{cmap[j.client_id]?.name ?? "Sem cliente"}</div></div>
                  <Pill s={j.status} />
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <Pill s={j.category} />
                  <span>{dateTimeBR(j.start)} · {durationLabel(j.duration_hours)}</span>
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-1.5"><Users className="size-3.5" />{j.team || "Sem equipe"}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1.5 truncate"><MapPin className="size-3.5 shrink-0" />{j.address || "—"}</div>
                {c && (
                  <div>
                    <div className="flex justify-between text-xs mb-1"><span>Custo {brl(c.total)}</span><span className="text-muted-foreground">Orçado {brl(c.budget)}</span></div>
                    <Progress value={pct} tone={pct > 100 ? "bad" : pct > 80 ? "amber" : "good"} />
                    <div className={`text-xs mt-1 font-semibold ${c.profit >= 0 ? "text-[#3FB950]" : "text-[#FF7B72]"}`} data-testid={`obra-card-margin-${j.id}`}>Lucro {brl(c.profit)} · margem {c.margin.toLocaleString("pt-BR")}%</div>
                  </div>
                )}
              </Link>
            );
          })}
          {jobs && !list.length && <Empty text="Nenhuma obra encontrada." testid="obras-empty" />}
        </div>
      )}
      <JobFormDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
