import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Copy, HardHat, MoreVertical, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Chips, Empty, Field, PageHeader, Pill, SearchBox, TInput, opts } from "@/components/common";
import { apiDelete, apiPost } from "@/lib/api";
import { QUOTE_STATUSES, addHours, brl, dateBR, dateTimeBR, lookup, nowLocal, useAction, useClients, useList } from "@/lib/format";
import type { ConvertIn, ConvertOut, Quote } from "@/lib/types";

export default function Orcamentos() {
  const nav = useNavigate();
  const { data: quotes } = useList<Quote>("quotes");
  const { data: clients } = useClients();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [convert, setConvert] = useState<Quote | null>(null);
  const act = useAction();
  const cmap = lookup(clients);
  const list = (quotes ?? []).filter((x) => (!status || x.status === status) && (!q || `${x.number} ${x.title} ${cmap[x.client_id]?.name ?? ""}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div>
      <PageHeader title="Orçamentos / Propostas" subtitle="Crie, envie, aprove e converta em obra com um toque"
        actions={<Button className="h-12 font-bold" onClick={() => nav("/orcamentos/novo")} data-testid="quotes-new-btn"><Plus className="size-4" /> Novo orçamento</Button>} />
      <div className="flex flex-col gap-3 mb-4">
        <SearchBox testid="quotes-search" value={q} onChange={setQ} placeholder="Buscar nº, título ou cliente..." />
        <Chips testid="quotes-filter-status" value={status} onChange={setStatus} options={opts(QUOTE_STATUSES, "Todos")} />
      </div>
      <div className="flex flex-col gap-2" data-testid="quotes-list">
        {list.map((x) => (
          <div key={x.id} className="rounded-2xl border border-line bg-panel p-4 flex items-center gap-3 hover:border-amber/50 transition-colors duration-150 animate-rise" data-testid={`quote-row-${x.id}`}>
            <Link to={`/orcamentos/${x.id}`} className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-amber">{x.number}</span><Pill s={x.category} /><Pill s={x.status} testid={`quote-status-${x.id}`} /></div>
              <div className="font-semibold mt-1 truncate">{x.title}</div>
              <div className="text-xs text-muted-foreground truncate">{cmap[x.client_id]?.name ?? "—"} · validade {dateBR(x.valid_until)}</div>
            </Link>
            <div className="text-right shrink-0">
              <div className="font-mono font-bold">{brl(x.total)}</div>
              {x.job_id ? <Link to={`/obras/${x.job_id}`} className="text-xs text-[#3FB950]" data-testid={`quote-job-link-${x.id}`}>Obra criada →</Link>
                : (x.status === "Aprovado" || x.status === "Enviado") && <button type="button" onClick={() => setConvert(x)} className="text-xs text-amber font-semibold" data-testid={`quote-convert-inline-${x.id}`}>Converter em obra</button>}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger render={<button type="button" className="h-11 w-11 grid place-items-center rounded-xl hover:bg-subtle" data-testid={`quote-actions-${x.id}`} aria-label="Ações" />}>
                <MoreVertical className="size-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => nav(`/orcamentos/${x.id}`)} data-testid={`quote-edit-${x.id}`}><Pencil className="size-4" /> Editar</DropdownMenuItem>
                <DropdownMenuItem onClick={() => act.mutate(() => apiPost<Quote>(`/quotes/${x.id}/duplicate`), { onSuccess: (r) => toast.success(`Duplicado como ${(r as Quote).number}`) })} data-testid={`quote-duplicate-${x.id}`}><Copy className="size-4" /> Duplicar</DropdownMenuItem>
                <DropdownMenuItem onClick={() => nav(`/orcamentos/${x.id}/imprimir`)} data-testid={`quote-print-${x.id}`}><Printer className="size-4" /> Imprimir / Compartilhar</DropdownMenuItem>
                {!x.job_id && <DropdownMenuItem onClick={() => setConvert(x)} data-testid={`quote-convert-${x.id}`}><HardHat className="size-4" /> Converter em obra</DropdownMenuItem>}
                <DropdownMenuItem variant="destructive" onClick={() => confirm(`Excluir ${x.number}?`) && act.mutate(() => apiDelete(`/quotes/${x.id}`), { onSuccess: () => toast.success("Orçamento excluído") })} data-testid={`quote-delete-${x.id}`}><Trash2 className="size-4" /> Excluir</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
        {quotes && !list.length && <Empty text="Nenhum orçamento encontrado." testid="quotes-empty" />}
      </div>
      <ConvertDialog quote={convert} onClose={() => setConvert(null)} address={convert ? cmap[convert.client_id]?.address ?? "" : ""} />
    </div>
  );
}

export function ConvertDialog({ quote, onClose, address }: { quote: Quote | null; onClose: () => void; address: string }) {
  const nav = useNavigate();
  const act = useAction();
  const [f, setF] = useState<ConvertIn>({ start: "", duration_hours: 8, team: "", address: "", entry_percent: 50 });
  const [lastId, setLastId] = useState("");
  if (quote && quote.id !== lastId) {
    setLastId(quote.id);
    setF({ start: nowLocal().slice(0, 11) + "08:00", duration_hours: 8, team: "", address, entry_percent: 50 });
  }
  const save = () => {
    if (!quote) return;
    act.mutate(() => apiPost<ConvertOut>(`/quotes/${quote.id}/convert`, f), {
      onSuccess: (r) => {
        const o = r as ConvertOut;
        toast.success(`Obra criada! ${o.materials_created} materiais e ${o.receivables_created} parcelas a receber gerados.`);
        onClose(); nav(`/obras/${o.job.id}`);
      },
    });
  };
  return (
    <Dialog open={!!quote} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-panel border-line" data-testid="convert-dialog">
        <DialogHeader><DialogTitle className="font-heading text-xl">Converter em obra</DialogTitle></DialogHeader>
        {quote && <p className="text-sm text-muted-foreground">{quote.number} · {quote.title} · {brl(quote.total)}. A lista de materiais e as parcelas de Contas a Receber serão geradas automaticamente.</p>}
        <div className="grid gap-3">
          <Field label="Início"><TInput type="datetime-local" data-testid="convert-start" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          <Field label="Tempo de execução (horas)"><TInput type="number" data-testid="convert-duration" value={f.duration_hours} onChange={(e) => setF({ ...f, duration_hours: Number(e.target.value) })} /></Field>
          <div className="text-xs text-muted-foreground">Término previsto: {dateTimeBR(addHours(f.start, f.duration_hours))}</div>
          <Field label="Equipe / técnico"><TInput data-testid="convert-team" value={f.team} onChange={(e) => setF({ ...f, team: e.target.value })} placeholder="Ex.: Equipe Elétrica A" /></Field>
          <Field label="Endereço"><TInput data-testid="convert-address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Entrada (%) — restante na conclusão"><TInput type="number" data-testid="convert-entry" value={f.entry_percent} onChange={(e) => setF({ ...f, entry_percent: Number(e.target.value) })} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={onClose}>Cancelar</Button>
          <Button className="h-12 font-bold" onClick={save} disabled={act.isPending} data-testid="convert-submit">Criar obra</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
