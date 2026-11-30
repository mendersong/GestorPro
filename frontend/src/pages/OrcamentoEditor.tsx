import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, HardHat, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Chips, Field, NSelect, Panel, SectionTitle, TArea, TInput, VoiceButton, opts } from "@/components/common";
import { ConvertDialog } from "@/pages/Orcamentos";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { QUOTE_STATUSES, UNITS, brl, lookup, todayLocal, useAction, useClients, useMaterials } from "@/lib/format";
import type { Quote, QuoteIn, QuoteItem } from "@/lib/types";

const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const EMPTY: QuoteIn = {
  client_id: "", title: "", category: "Elétrica", scope: "", items: [], discount: 0, extra_fees: 0, valid_until: "", status: "Rascunho",
  terms: "Entrada de 50% na aprovação e saldo na conclusão. Pagamento via Pix, boleto ou transferência. Garantia de 12 meses sobre os serviços executados.",
};
const newItem = (): QuoteItem => ({ description: "", kind: "Serviço", quantity: 1, unit: "un", unit_price: 0, material_id: null });

export default function OrcamentoEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const act = useAction();
  const { data: clients } = useClients();
  const { data: mats } = useMaterials();
  const mmap = lookup(mats);
  const { data: quote } = useQuery({ queryKey: ["quotes", id], queryFn: () => apiGet<Quote>(`/quotes/${id}`), enabled: !!id });
  const [f, setF] = useState<QuoteIn>({ ...EMPTY, valid_until: plusDays(15), items: [newItem()] });
  const [convert, setConvert] = useState<Quote | null>(null);

  useEffect(() => {
    if (quote) { const { id: _a, number: _b, subtotal: _c, total: _d, job_id: _e, created_at: _f, ...rest } = quote; setF(rest); }
  }, [quote]);

  const setItem = (i: number, patch: Partial<QuoteItem>) => setF((p) => ({ ...p, items: p.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }));
  const pickMaterial = (i: number, mid: string) => {
    const m = mmap[mid];
    if (!mid || !m) { setItem(i, { material_id: null }); return; }
    setItem(i, { material_id: mid, description: m.name, unit: m.unit, kind: "Material", unit_price: Math.round(m.unit_cost * 1.3 * 100) / 100 });
  };
  const subtotal = f.items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const total = subtotal - f.discount + f.extra_fees;

  const save = (then?: (q: Quote) => void) => {
    if (!f.client_id) { toast.error("Selecione o cliente."); return; }
    if (!f.title.trim()) { toast.error("Informe o título."); return; }
    const body = { ...f, items: f.items.filter((it) => it.description.trim()) };
    act.mutate(() => (id ? apiPut<Quote>(`/quotes/${id}`, body) : apiPost<Quote>("/quotes", body)), {
      onSuccess: (r) => { const q = r as Quote; toast.success(`Orçamento ${q.number} salvo`); if (then) then(q); else if (!id) nav(`/orcamentos/${q.id}`, { replace: true }); },
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-24">
      <button type="button" onClick={() => nav("/orcamentos")} className="text-sm text-muted-foreground flex items-center gap-1 w-fit hover:text-amber" data-testid="quote-back-btn"><ArrowLeft className="size-4" /> Orçamentos</button>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-mono text-xs text-amber" data-testid="quote-number">{quote?.number ?? "Novo orçamento"}</p>
          <h1 className="font-heading text-2xl md:text-3xl font-bold" data-testid="page-title">{id ? "Editar orçamento" : "Novo orçamento"}</h1>
        </div>
        {id && (
          <div className="flex gap-2">
            <Button variant="outline" className="h-12" onClick={() => save(() => nav(`/orcamentos/${id}/imprimir`))} data-testid="quote-editor-print"><Printer className="size-4" /> Proposta</Button>
            {!quote?.job_id && <Button variant="outline" className="h-12" onClick={() => save((q) => setConvert(q))} data-testid="quote-editor-convert"><HardHat className="size-4" /> Converter em obra</Button>}
          </div>
        )}
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <Panel className="grid sm:grid-cols-2 gap-4">
            <Field label="Cliente"><NSelect testid="quote-client" value={f.client_id} onChange={(v) => setF({ ...f, client_id: v })} placeholder="Selecione o cliente" options={(clients ?? []).map((c) => ({ value: c.id, label: c.name }))} /></Field>
            <Field label="Categoria"><Chips testid="quote-category" value={f.category} onChange={(v) => setF({ ...f, category: v as QuoteIn["category"] })} options={opts(["Civil", "Elétrica", "Misto"])} /></Field>
            <Field label="Título" className="sm:col-span-2"><TInput data-testid="quote-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ex.: Instalação elétrica residencial" /></Field>
            <Field label="Escopo / descrição" className="sm:col-span-2">
              <div className="flex gap-2"><TArea data-testid="quote-scope" value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })} />
                <VoiceButton testid="quote-scope-voice" onText={(t) => setF((p) => ({ ...p, scope: (p.scope + " " + t).trim() }))} /></div>
            </Field>
          </Panel>
          <Panel>
            <SectionTitle action={<Button size="sm" variant="outline" className="h-10" onClick={() => setF({ ...f, items: [...f.items, newItem()] })} data-testid="quote-add-item"><Plus className="size-4" /> Item</Button>}>Itens (materiais, mão de obra e serviços)</SectionTitle>
            <div className="flex flex-col gap-3" data-testid="quote-items">
              {f.items.map((it, i) => (
                <div key={i} className="rounded-xl border border-line bg-background p-3 grid grid-cols-2 sm:grid-cols-12 gap-2" data-testid={`quote-item-${i}`}>
                  <div className="col-span-2 sm:col-span-12 flex gap-2">
                    <NSelect testid={`quote-item-kind-${i}`} value={it.kind} onChange={(v) => setItem(i, { kind: v as QuoteItem["kind"] })} options={opts(["Material", "Mão de Obra", "Serviço"])} className="max-w-[150px]" />
                    {it.kind === "Material" && <NSelect testid={`quote-item-material-${i}`} value={it.material_id ?? ""} onChange={(v) => pickMaterial(i, v)} placeholder="Do estoque (opcional)" options={(mats ?? []).map((m) => ({ value: m.id, label: m.name }))} />}
                    <button type="button" onClick={() => setF({ ...f, items: f.items.filter((_, k) => k !== i) })} className="h-12 w-12 shrink-0 grid place-items-center rounded-xl text-[#FF7B72] hover:bg-subtle" data-testid={`quote-item-remove-${i}`} aria-label="Remover item"><Trash2 className="size-4" /></button>
                  </div>
                  <TInput className="col-span-2 sm:col-span-12" data-testid={`quote-item-desc-${i}`} placeholder="Descrição" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
                  <TInput className="sm:col-span-3" data-testid={`quote-item-qty-${i}`} type="number" inputMode="decimal" placeholder="Qtd." value={it.quantity} onChange={(e) => setItem(i, { quantity: Number(e.target.value) })} />
                  <TInput className="sm:col-span-2" list="units-list" data-testid={`quote-item-unit-${i}`} placeholder="Un." value={it.unit} onChange={(e) => setItem(i, { unit: e.target.value })} />
                  <TInput className="sm:col-span-3" data-testid={`quote-item-price-${i}`} type="number" inputMode="decimal" placeholder="Preço unit. (R$)" value={it.unit_price} onChange={(e) => setItem(i, { unit_price: Number(e.target.value) })} />
                  <div className="sm:col-span-4 h-12 flex items-center justify-end font-mono font-bold" data-testid={`quote-item-subtotal-${i}`}>{brl(it.quantity * it.unit_price)}</div>
                </div>
              ))}
              <datalist id="units-list">{[...UNITS, "m²", "m³", "dia", "h", "serv", "vb"].map((u) => <option key={u} value={u} />)}</datalist>
            </div>
          </Panel>
          <Panel className="grid gap-4">
            <Field label="Condições / observações"><TArea data-testid="quote-terms" value={f.terms} onChange={(e) => setF({ ...f, terms: e.target.value })} /></Field>
          </Panel>
        </div>
        <div className="flex flex-col gap-4">
          <Panel className="flex flex-col gap-4 lg:sticky lg:top-6">
            <Field label="Status"><NSelect testid="quote-status" value={f.status} onChange={(v) => setF({ ...f, status: v as QuoteIn["status"] })} options={opts(QUOTE_STATUSES)} /></Field>
            <Field label="Validade"><TInput type="date" data-testid="quote-valid-until" min={todayLocal()} value={f.valid_until} onChange={(e) => setF({ ...f, valid_until: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Desconto (R$)"><TInput type="number" inputMode="decimal" data-testid="quote-discount" value={f.discount} onChange={(e) => setF({ ...f, discount: Number(e.target.value) })} /></Field>
              <Field label="Taxas extras (R$)"><TInput type="number" inputMode="decimal" data-testid="quote-fees" value={f.extra_fees} onChange={(e) => setF({ ...f, extra_fees: Number(e.target.value) })} /></Field>
            </div>
            <div className="border-t border-line pt-3 flex flex-col gap-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="font-mono" data-testid="quote-subtotal">{brl(subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Desconto</span><span className="font-mono text-[#FF7B72]">− {brl(f.discount)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Taxas</span><span className="font-mono">+ {brl(f.extra_fees)}</span></div>
              <div className="flex justify-between items-end mt-2"><span className="font-semibold">Total</span><span className="font-mono text-2xl font-bold text-amber" data-testid="quote-total">{brl(total)}</span></div>
            </div>
            <Button className="h-14 font-bold text-base" onClick={() => save()} disabled={act.isPending} data-testid="quote-save-btn">Salvar orçamento</Button>
          </Panel>
        </div>
      </div>
      <ConvertDialog quote={convert} onClose={() => setConvert(null)} address={convert ? lookup(clients)[convert.client_id]?.address ?? "" : ""} />
    </div>
  );
}
