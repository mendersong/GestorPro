import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Clock, MapPin, Users } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { Chips, NSelect, Pill, opts } from "@/components/common";
import { CAT_COLOR, JOB_STATUSES, dateTimeBR, durationLabel, lookup, timeBR, todayLocal } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Client, Job } from "@/lib/types";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const pad = (n: number) => String(n).padStart(2, "0");

export function ServiceCalendar({ jobs, clients, testid = "service-calendar" }: { jobs: Job[]; clients: Client[]; testid?: string }) {
  const today = todayLocal();
  const [ym, setYm] = useState(() => ({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }));
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [team, setTeam] = useState("");
  const [client, setClient] = useState("");
  const [day, setDay] = useState(today);
  const [open, setOpen] = useState<Job | null>(null);
  const cmap = lookup(clients);
  const teams = useMemo(() => [...new Set(jobs.map((j) => j.team).filter(Boolean))], [jobs]);

  const filtered = jobs.filter((j) => j.start && (!cat || j.category === cat) && (!status || j.status === status) && (!team || j.team === team) && (!client || j.client_id === client));
  const onDay = (d: string) => filtered.filter((j) => j.start.slice(0, 10) <= d && (j.end || j.start).slice(0, 10) >= d);

  const first = new Date(ym.y, ym.m, 1).getDay();
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => `${ym.y}-${pad(ym.m + 1)}-${pad(i + 1)}`)];
  const move = (k: number) => setYm(({ y, m }) => { const d = new Date(y, m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  return (
    <div data-testid={testid}>
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-lg font-bold" data-testid={`${testid}-month`}>{MONTHS[ym.m]} {ym.y}</h3>
          <div className="flex gap-1">
            <button type="button" onClick={() => move(-1)} data-testid={`${testid}-prev`} className="h-10 w-10 grid place-items-center rounded-xl border border-line hover:border-amber transition-colors duration-150" aria-label="Mês anterior"><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => { setYm({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }); setDay(today); }} data-testid={`${testid}-today`} className="h-10 px-3 rounded-xl border border-line text-sm hover:border-amber transition-colors duration-150">Hoje</button>
            <button type="button" onClick={() => move(1)} data-testid={`${testid}-next`} className="h-10 w-10 grid place-items-center rounded-xl border border-line hover:border-amber transition-colors duration-150" aria-label="Próximo mês"><ChevronRight className="size-4" /></button>
          </div>
        </div>
        <Chips testid={`${testid}-filter-category`} value={cat} onChange={setCat} options={opts(["Civil", "Elétrica", "Misto"], "Todos")} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <NSelect testid={`${testid}-filter-status`} value={status} onChange={setStatus} placeholder="Todos os status" options={opts(JOB_STATUSES)} />
          <NSelect testid={`${testid}-filter-team`} value={team} onChange={setTeam} placeholder="Todas as equipes" options={opts(teams)} />
          <NSelect testid={`${testid}-filter-client`} value={client} onChange={setClient} placeholder="Todos os clientes" options={clients.map((c) => ({ value: c.id, label: c.name }))} />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
        {WEEK.map((w) => <div key={w}>{w}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const list = onDay(d);
          return (
            <button key={d} type="button" onClick={() => setDay(d)} data-testid={`${testid}-day-${d}`}
              className={cn("min-h-[52px] md:min-h-[86px] rounded-lg border p-1 text-left flex flex-col gap-0.5 transition-colors duration-150 overflow-hidden",
                d === day ? "border-amber bg-amber/10" : "border-line bg-background hover:border-amber/50")}>
              <span className={cn("text-xs font-mono", d === today && "rounded bg-amber text-black px-1 font-bold")}>{+d.slice(8)}</span>
              <div className="flex md:hidden flex-wrap gap-0.5">{list.slice(0, 4).map((j) => <span key={j.id} className="h-1.5 w-1.5 rounded-full" style={{ background: CAT_COLOR[j.category] }} />)}</div>
              <div className="hidden md:flex flex-col gap-0.5">
                {list.slice(0, 3).map((j) => (
                  <span key={j.id} onClick={(e) => { e.stopPropagation(); setOpen(j); }} data-testid={`${testid}-event-${j.id}`}
                    className="truncate rounded px-1 text-[10px] font-semibold text-black cursor-pointer hover:opacity-80" style={{ background: CAT_COLOR[j.category] }}>
                    {timeBR(j.start)} {j.title}
                  </span>
                ))}
                {list.length > 3 && <span className="text-[10px] text-muted-foreground">+{list.length - 3}</span>}
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-col gap-2" data-testid={`${testid}-day-list`}>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Serviços em {day.slice(8)}/{day.slice(5, 7)}/{day.slice(0, 4)}</div>
        {onDay(day).length === 0 && <div className="text-sm text-muted-foreground">Nenhum serviço neste dia.</div>}
        {onDay(day).map((j) => (
          <button key={j.id} type="button" onClick={() => setOpen(j)} data-testid={`${testid}-item-${j.id}`}
            className="flex items-center gap-3 rounded-xl border border-line bg-background p-3 text-left hover:border-amber/50 transition-colors duration-150 min-h-[56px]">
            <span className="h-10 w-1.5 rounded-full shrink-0" style={{ background: CAT_COLOR[j.category] }} />
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate">{j.title}</div>
              <div className="text-xs text-muted-foreground">{timeBR(j.start)} · {durationLabel(j.duration_hours)} · {j.team || "Sem equipe"}</div>
            </div>
            <Pill s={j.status} />
          </button>
        ))}
      </div>
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="bg-panel border-line" data-testid={`${testid}-job-dialog`}>
          {open && (
            <>
              <DialogHeader><DialogTitle className="font-heading text-xl pr-6">{open.title}</DialogTitle></DialogHeader>
              <div className="flex gap-2 flex-wrap"><Pill s={open.category} /><Pill s={open.status} /></div>
              <div className="grid gap-2 text-sm">
                <div><span className="text-muted-foreground">Cliente: </span>{cmap[open.client_id]?.name ?? "—"}</div>
                <div className="flex items-center gap-2"><Clock className="size-4 text-amber" />{dateTimeBR(open.start)} → {dateTimeBR(open.end)}</div>
                <div><span className="text-muted-foreground">Tempo de execução: </span><span data-testid={`${testid}-job-duration`}>{durationLabel(open.duration_hours)}</span></div>
                <div className="flex items-center gap-2"><Users className="size-4 text-amber" />{open.team || "Sem equipe definida"}</div>
                <div className="flex items-center gap-2"><MapPin className="size-4 text-amber" />{open.address || "—"}</div>
              </div>
              <Link to={`/obras/${open.id}`} className={cn(buttonVariants(), "h-12 font-bold")} data-testid={`${testid}-open-job`}>Abrir obra</Link>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
