import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HandCoins, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chips, Empty, Field, Kpi, PageHeader, Panel, SectionTitle, TInput, Toggle } from "@/components/common";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { brl, dateBR, lookup, num, todayLocal, useAction, useJobs, useList } from "@/lib/format";
import type { JobCost, Receivable, Settings, Summary, TitheAllocation } from "@/lib/types";

const BASIS = [{ value: "bruto", label: "Receita bruta recebida" }, { value: "liquido", label: "Lucro líquido (caixa)" }, { value: "selecionados", label: "Recebimentos selecionados" }];

export default function Financas() {
  const { data: s } = useQuery({ queryKey: ["summary"], queryFn: () => apiGet<Summary>("/summary") });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => apiGet<Settings>("/settings") });
  const { data: costs } = useList<JobCost>("job-costs");
  const { data: jobs } = useJobs();
  const { data: recs } = useList<Receivable>("receivables");
  const { data: allocs } = useList<TitheAllocation>("tithe-allocations");
  const jmap = lookup(jobs);
  const act = useAction();
  const [cfg, setCfg] = useState<Settings | null>(null);
  const [al, setAl] = useState({ amount: "", date: todayLocal(), note: "" });
  useEffect(() => { if (settings) setCfg(settings); }, [settings]);

  const saveCfg = (next: Settings, msg: string) => { setCfg(next); act.mutate(() => apiPut("/settings", next), { onSuccess: () => toast.success(msg) }); };
  const received = (recs ?? []).filter((r) => r.received_amount > 0);
  const totalRevenue = (s?.received_total ?? 0) + (s?.receivable_open ?? 0);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Finanças & Dízimo" subtitle="Visão consolidada de receitas, despesas, custos e margens" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="finance-kpis">
        <Kpi testid="fin-received" label="Receita recebida" value={brl(s?.received_total)} tone="good" />
        <Kpi testid="fin-receivable" label="A receber" value={brl(s?.receivable_open)} />
        <Kpi testid="fin-paid" label="Despesas pagas" value={brl(s?.paid_total)} tone="bad" />
        <Kpi testid="fin-payable" label="A pagar" value={brl(s?.payable_open)} />
        <Kpi testid="fin-expenses" label="Gastos adicionais" value={brl(s?.expenses_total)} tone="amber" />
        <Kpi testid="fin-job-costs" label="Custo de obras" value={brl(s?.job_costs_total)} />
        <Kpi testid="fin-cash" label="Saldo de caixa" value={brl(s?.cash_balance)} tone={(s?.cash_balance ?? 0) >= 0 ? "good" : "bad"} hint="Recebido − pago − gastos" />
        <Kpi testid="fin-profit" label="Lucro estimado" value={brl(s?.estimated_profit)} tone={(s?.estimated_profit ?? 0) >= 0 ? "good" : "bad"} hint={`Margem ${s?.profit_margin.toLocaleString("pt-BR") ?? 0}% de ${brl(totalRevenue)}`} />
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <Panel className="lg:col-span-3" data-testid="finance-job-margins">
          <SectionTitle>Margem por obra (orçado x custo real)</SectionTitle>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[520px]">
              <thead><tr className="text-left text-xs uppercase tracking-wider text-muted-foreground"><th className="py-2">Obra</th><th className="py-2 text-right">Orçado</th><th className="py-2 text-right">Custo</th><th className="py-2 text-right">Lucro</th><th className="py-2 text-right">Margem</th></tr></thead>
              <tbody>
                {(costs ?? []).filter((c) => jmap[c.job_id]?.status !== "Cancelado").map((c) => (
                  <tr key={c.job_id} className="border-t border-line" data-testid={`finance-job-row-${c.job_id}`}>
                    <td className="py-2.5 pr-2"><Link to={`/obras/${c.job_id}?tab=custos`} className="hover:text-amber">{jmap[c.job_id]?.title ?? "—"}</Link></td>
                    <td className="py-2.5 text-right font-mono">{brl(c.budget)}</td>
                    <td className="py-2.5 text-right font-mono">{brl(c.total)}</td>
                    <td className={`py-2.5 text-right font-mono ${c.profit >= 0 ? "text-[#3FB950]" : "text-[#FF7B72]"}`}>{brl(c.profit)}</td>
                    <td className="py-2.5 text-right font-mono">{c.margin.toLocaleString("pt-BR")}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="lg:col-span-2 flex flex-col gap-4" data-testid="tithe-panel">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><HandCoins className="size-5 text-amber" /><h2 className="font-heading text-lg font-bold">Dízimo</h2></div>
            {cfg && <Toggle testid="tithe-toggle" checked={cfg.tithe_enabled} label={cfg.tithe_enabled ? "Desativar Dízimo" : "Ativar Dízimo"}
              onChange={(v) => saveCfg({ ...cfg, tithe_enabled: v }, v ? "Dízimo ativado" : "Dízimo desativado (configurações mantidas)")} />}
          </div>
          {cfg && !cfg.tithe_enabled && <p className="text-sm text-muted-foreground" data-testid="tithe-disabled-msg">Dízimo desativado. Os cálculos estão ocultos e suas configurações ({num(cfg.tithe_percent)}% sobre {BASIS.find((b) => b.value === cfg.tithe_basis)?.label.toLowerCase()}) foram preservadas.</p>}
          {cfg?.tithe_enabled && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Percentual (%)"><TInput type="number" inputMode="decimal" data-testid="tithe-percent" value={cfg.tithe_percent} onChange={(e) => setCfg({ ...cfg, tithe_percent: Number(e.target.value) })} /></Field>
                <div className="flex items-end"><Button className="h-12 w-full font-bold" data-testid="tithe-save" onClick={() => saveCfg(cfg, "Configuração do dízimo salva")}>Salvar</Button></div>
              </div>
              <Field label="Base de cálculo"><Chips testid="tithe-basis" value={cfg.tithe_basis} onChange={(v) => saveCfg({ ...cfg, tithe_basis: v as Settings["tithe_basis"] }, "Base de cálculo atualizada")} options={BASIS} /></Field>
              {cfg.tithe_basis === "selecionados" && (
                <div className="flex flex-col gap-1 max-h-48 overflow-y-auto rounded-xl border border-line p-2" data-testid="tithe-selected-list">
                  {received.map((r) => (
                    <label key={r.id} className="flex items-center gap-2 text-sm min-h-[40px]">
                      <input type="checkbox" className="size-5 accent-[#FF9F1C]" checked={cfg.tithe_selected_ids.includes(r.id)} data-testid={`tithe-select-${r.id}`}
                        onChange={(e) => saveCfg({ ...cfg, tithe_selected_ids: e.target.checked ? [...cfg.tithe_selected_ids, r.id] : cfg.tithe_selected_ids.filter((x) => x !== r.id) }, "Seleção atualizada")} />
                      <span className="flex-1 truncate">{r.description}</span><span className="font-mono">{brl(r.received_amount)}</span>
                    </label>
                  ))}
                  {!received.length && <Empty text="Nenhum recebimento ainda." />}
                </div>
              )}
              <div className="rounded-2xl bg-amber/10 border border-amber/30 p-4" data-testid="tithe-calculation">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Base {brl(s?.tithe_base)} × {num(s?.tithe_percent ?? 0)}%</div>
                <div className="font-mono text-3xl font-bold text-amber mt-1" data-testid="tithe-due">{brl(s?.tithe_due)}</div>
                <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
                  <div><div className="text-xs text-muted-foreground">Reservado / destinado</div><div className="font-mono" data-testid="tithe-allocated">{brl(s?.tithe_allocated)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Pendente</div><div className="font-mono text-[#FF7B72]" data-testid="tithe-pending">{brl(s?.tithe_pending)}</div></div>
                </div>
              </div>
              <div>
                <SectionTitle>Registrar destinação</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                  <TInput data-testid="tithe-alloc-amount" inputMode="decimal" placeholder="Valor (R$)" value={al.amount} onChange={(e) => setAl({ ...al, amount: e.target.value })} />
                  <TInput type="date" data-testid="tithe-alloc-date" value={al.date} onChange={(e) => setAl({ ...al, date: e.target.value })} />
                  <TInput className="col-span-2" data-testid="tithe-alloc-note" placeholder="Observação (ex.: igreja, mês)" value={al.note} onChange={(e) => setAl({ ...al, note: e.target.value })} />
                  <Button className="h-12 col-span-2 font-bold" data-testid="tithe-alloc-submit" onClick={() => {
                    const v = parseFloat(al.amount.replace(",", "."));
                    if (!v) { toast.error("Informe o valor."); return; }
                    act.mutate(() => apiPost("/tithe-allocations", { amount: v, date: al.date, note: al.note }), { onSuccess: () => { toast.success("Destinação registrada"); setAl({ amount: "", date: todayLocal(), note: "" }); } });
                  }}>Registrar</Button>
                </div>
                <div className="flex flex-col gap-1 mt-3" data-testid="tithe-alloc-list">
                  {(allocs ?? []).map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-2 text-sm py-1.5 border-b border-line last:border-0">
                      <span className="truncate">{dateBR(a.date)} · {a.note || "Dízimo"}</span>
                      <span className="flex items-center gap-2"><span className="font-mono">{brl(a.amount)}</span>
                        <button type="button" onClick={() => act.mutate(() => apiDelete(`/tithe-allocations/${a.id}`))} className="text-[#FF7B72] p-1" data-testid={`tithe-alloc-delete-${a.id}`} aria-label="Excluir"><Trash2 className="size-4" /></button></span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
