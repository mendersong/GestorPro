import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Camera, FileText, HandCoins, HardHat, PackageX, Receipt, TrendingUp, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, Kpi, Panel, Pill, SectionTitle } from "@/components/common";
import { ServiceCalendar } from "@/components/ServiceCalendar";
import { useQuick } from "@/components/quick/QuickContext";
import { apiGet } from "@/lib/api";
import { brl, dateBR, dateTimeBR, durationLabel, num, useClients, useJobs } from "@/lib/format";
import type { Summary } from "@/lib/types";

export default function Dashboard() {
  const nav = useNavigate();
  const quick = useQuick();
  const { data: s, isError } = useQuery({ queryKey: ["summary"], queryFn: () => apiGet<Summary>("/summary") });
  const { data: jobs } = useJobs();
  const { data: clients } = useClients();
  const v = (x?: number) => (s && !isError ? brl(x) : "—");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3 animate-rise">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber">Painel Inicial</p>
          <h1 className="font-heading text-2xl md:text-4xl font-bold tracking-tight" data-testid="page-title">Visão geral da operação</h1>
          <p className="text-sm text-muted-foreground mt-1">Hoje é {dateBR(s?.today)} · obras, finanças e estoque em tempo real</p>
        </div>
        <div className="flex gap-2 md:hidden w-full">
          <button type="button" onClick={() => quick.openExpense()} data-testid="dashboard-quick-expense" className="flex-1 h-14 rounded-2xl bg-amber text-black font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform duration-100"><Receipt className="size-5" />+ Gasto Rápido</button>
          <button type="button" onClick={() => quick.openPhoto()} data-testid="dashboard-quick-photo" className="flex-1 h-14 rounded-2xl border border-line bg-panel font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform duration-100"><Camera className="size-5" />+ Foto da Obra</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="dashboard-kpis">
        <Kpi testid="kpi-receivable" label="Contas a Receber" value={v(s?.receivable_open)} icon={<ArrowDownLeft className="size-4" />} tone="good" hint={`Recebido: ${v(s?.received_total)}`} onClick={() => nav("/receber")} />
        <Kpi testid="kpi-payable" label="Contas a Pagar" value={v(s?.payable_open)} icon={<ArrowUpRight className="size-4" />} tone="bad" hint={`Pago: ${v(s?.paid_total)}`} onClick={() => nav("/pagar")} />
        <Kpi testid="kpi-profit" label="Lucro Estimado" value={v(s?.estimated_profit)} icon={<TrendingUp className="size-4" />} tone={(s?.estimated_profit ?? 0) >= 0 ? "good" : "bad"} hint={`Margem ${s ? s.profit_margin.toLocaleString("pt-BR") : "—"}% · Caixa ${v(s?.cash_balance)}`} onClick={() => nav("/financas")} />
        <Kpi testid="kpi-job-costs" label="Custo de Obras" value={v(s?.job_costs_total)} icon={<HardHat className="size-4" />} onClick={() => nav("/obras")} />
        <Kpi testid="kpi-expenses" label="Gastos Adicionais" value={v(s?.expenses_total)} icon={<Receipt className="size-4" />} tone="amber" onClick={() => nav("/gastos")} />
        <Kpi testid="kpi-quotes" label="Orçamentos Abertos" value={v(s?.quotes_open_value)} icon={<FileText className="size-4" />} hint={`${s?.quotes_open_count ?? 0} enviados/aprovados`} onClick={() => nav("/orcamentos")} />
        <Kpi testid="kpi-low-stock" label="Estoque Baixo" value={s ? `${s.low_stock.length} itens` : "—"} icon={<PackageX className="size-4" />} tone={(s?.low_stock.length ?? 0) > 0 ? "bad" : "good"} onClick={() => nav("/estoque")} />
        {s?.tithe_enabled ? (
          <Kpi testid="kpi-tithe" label={`Dízimo (${num(s.tithe_percent)}%)`} value={brl(s.tithe_due)} icon={<HandCoins className="size-4" />} tone="amber" hint={`Reservado ${brl(s.tithe_allocated)} · Pendente ${brl(s.tithe_pending)}`} onClick={() => nav("/financas")} />
        ) : (
          <Kpi testid="kpi-cash" label="Saldo de Caixa" value={v(s?.cash_balance)} icon={<Wallet className="size-4" />} onClick={() => nav("/financas")} />
        )}
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <Panel className="lg:col-span-3" data-testid="dashboard-chart">
          <SectionTitle>Receitas x Despesas (6 meses)</SectionTitle>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s?.monthly ?? []} margin={{ left: -10, right: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#30363D" vertical={false} />
                <XAxis dataKey="month" stroke="#8B949E" fontSize={12} />
                <YAxis stroke="#8B949E" fontSize={11} tickFormatter={(x: number) => `${Math.round(x / 1000)}k`} />
                <Tooltip formatter={(value: number) => brl(value)} contentStyle={{ background: "#161B22", border: "1px solid #30363D", borderRadius: 12 }} cursor={{ fill: "rgba(255,159,28,0.06)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="receitas" name="Receitas" fill="#10B981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="despesas" name="Despesas" fill="#FF9F1C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel className="lg:col-span-2" data-testid="dashboard-bills">
          <SectionTitle action={<AlertTriangle className="size-4 text-[#F85149]" />}>Vencidas e a vencer (7 dias)</SectionTitle>
          <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
            {s?.overdue_payables.map((p) => (
              <Link to="/pagar" key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-background border border-line p-3 hover:border-amber/50 transition-colors duration-150" data-testid={`dashboard-bill-pay-${p.id}`}>
                <div className="min-w-0"><div className="text-sm font-semibold truncate">{p.description}</div><div className="text-xs text-muted-foreground">Pagar · vence {dateBR(p.due_date)}</div></div>
                <div className="text-right"><div className="font-mono text-sm text-[#FF7B72]">{brl(p.amount)}</div><Pill s={p.status} /></div>
              </Link>
            ))}
            {s?.overdue_receivables.map((r) => (
              <Link to="/receber" key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-background border border-line p-3 hover:border-amber/50 transition-colors duration-150" data-testid={`dashboard-bill-rec-${r.id}`}>
                <div className="min-w-0"><div className="text-sm font-semibold truncate">{r.description}</div><div className="text-xs text-muted-foreground">Receber · vence {dateBR(r.due_date)}</div></div>
                <div className="text-right"><div className="font-mono text-sm text-[#3FB950]">{brl(r.amount - r.received_amount)}</div><Pill s={r.status} /></div>
              </Link>
            ))}
            {s && !s.overdue_payables.length && !s.overdue_receivables.length && <Empty text="Nenhuma conta vencida ou a vencer." />}
          </div>
        </Panel>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Panel className="lg:col-span-2" data-testid="dashboard-calendar-panel">
          <SectionTitle>Calendário de Serviços</SectionTitle>
          <ServiceCalendar jobs={jobs ?? []} clients={clients ?? []} testid="dashboard-calendar" />
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel data-testid="dashboard-upcoming">
            <SectionTitle>Próximas obras</SectionTitle>
            <div className="flex flex-col gap-2">
              {s?.upcoming_jobs.map((j) => (
                <Link key={j.id} to={`/obras/${j.id}`} className="rounded-xl border border-line bg-background p-3 hover:border-amber/50 transition-colors duration-150" data-testid={`dashboard-upcoming-${j.id}`}>
                  <div className="flex items-center justify-between gap-2"><span className="font-semibold text-sm truncate">{j.title}</span><Pill s={j.category} /></div>
                  <div className="text-xs text-muted-foreground mt-1">{dateTimeBR(j.start)} · {durationLabel(j.duration_hours)} · {j.team || "—"}</div>
                </Link>
              ))}
              {s && !s.upcoming_jobs.length && <Empty text="Nenhuma obra agendada." />}
            </div>
          </Panel>
          <Panel data-testid="dashboard-low-stock">
            <SectionTitle action={<Link to="/estoque" className="text-xs text-amber">Ver estoque</Link>}>Estoque baixo</SectionTitle>
            <div className="flex flex-col gap-1.5">
              {s?.low_stock.slice(0, 6).map((m) => (
                <div key={m.id} className="flex items-center justify-between text-sm" data-testid={`dashboard-low-stock-${m.id}`}>
                  <span className="truncate">{m.name}</span>
                  <span className="font-mono text-[#FF7B72] shrink-0">{num(m.stock)}/{num(m.min_stock)} {m.unit}</span>
                </div>
              ))}
              {s && !s.low_stock.length && <Empty text="Estoque em dia." />}
            </div>
          </Panel>
        </div>
      </div>

      <Panel data-testid="dashboard-photos">
        <SectionTitle action={<button type="button" onClick={() => quick.openPhoto()} className="text-xs text-amber" data-testid="dashboard-add-photo">+ Foto</button>}>Fotos de obra recentes</SectionTitle>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {s?.recent_photos.map((p) => (
            <Link key={p.id} to={`/obras/${p.job_id}?tab=fotos`} className="relative shrink-0 w-40 h-28 rounded-xl overflow-hidden group" data-testid={`dashboard-photo-${p.id}`}>
              <img src={p.image} alt={p.caption} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2">
                <Pill s={p.stage} /><div className="text-[11px] mt-1 truncate">{dateTimeBR(p.taken_at)}</div>
              </div>
            </Link>
          ))}
          {s && !s.recent_photos.length && <Empty text="Nenhuma foto ainda." />}
        </div>
      </Panel>
    </div>
  );
}
