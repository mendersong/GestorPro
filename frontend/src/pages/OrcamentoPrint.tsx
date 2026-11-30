import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MessageCircle, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { apiGet } from "@/lib/api";
import { brl, dateBR, num, useClients } from "@/lib/format";
import type { Quote, Settings } from "@/lib/types";

export default function OrcamentoPrint() {
  const { id } = useParams();
  const { data: q } = useQuery({ queryKey: ["quotes", id], queryFn: () => apiGet<Quote>(`/quotes/${id}`) });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: () => apiGet<Settings>("/settings") });
  const { data: clients } = useClients();
  if (!q) return <div className="p-6 text-muted-foreground">Carregando proposta...</div>;
  const c = clients?.find((x) => x.id === q.client_id);
  const company = settings?.company_name ?? "GestorPRO";

  const text = [
    `*Proposta ${q.number} — ${company}*`, `Cliente: ${c?.name ?? "—"}`, `Serviço: ${q.title} (${q.category})`, "",
    ...q.items.map((it) => `• ${it.description}: ${num(it.quantity)} ${it.unit} x ${brl(it.unit_price)} = ${brl(it.quantity * it.unit_price)}`),
    "", q.discount ? `Desconto: ${brl(q.discount)}` : "", q.extra_fees ? `Taxas: ${brl(q.extra_fees)}` : "",
    `*Total: ${brl(q.total)}*`, `Validade: ${dateBR(q.valid_until)}`, q.terms ? `\n${q.terms}` : "",
  ].filter((l) => l !== "").join("\n");
  const phone = (c?.phone ?? "").replace(/\D/g, "");
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: `Proposta ${q.number}`, text }); } catch { /* cancelado */ } }
    else { await navigator.clipboard.writeText(text); toast.success("Resumo copiado"); }
  };

  return (
    <div className="min-h-screen bg-[#E9ECEF] print:bg-white">
      <div className="no-print sticky top-0 z-10 bg-[#0D1117] border-b border-line px-4 py-3 flex flex-wrap gap-2 items-center">
        <Link to={`/orcamentos/${q.id}`} className="h-11 px-3 rounded-xl border border-line text-sm flex items-center gap-1.5" data-testid="print-back-btn"><ArrowLeft className="size-4" /> Voltar</Link>
        <button type="button" onClick={() => window.print()} className="h-11 px-4 rounded-xl bg-amber text-black font-bold text-sm flex items-center gap-1.5" data-testid="print-btn"><Printer className="size-4" /> Imprimir / PDF</button>
        <a href={`https://wa.me/${phone ? "55" + phone : ""}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="h-11 px-4 rounded-xl bg-[#25D366] text-black font-bold text-sm flex items-center gap-1.5" data-testid="print-whatsapp-btn"><MessageCircle className="size-4" /> WhatsApp</a>
        <button type="button" onClick={share} className="h-11 px-4 rounded-xl border border-line text-sm flex items-center gap-1.5" data-testid="print-share-btn"><Share2 className="size-4" /> Compartilhar</button>
      </div>
      <div className="mx-auto max-w-[820px] bg-white text-[#111] p-6 md:p-12 my-4 md:my-8 shadow-xl print:shadow-none print:my-0 font-sans" data-testid="proposal-document">
        <div className="flex justify-between items-start border-b-4 border-[#FF9F1C] pb-4">
          <div><div className="font-heading text-2xl font-bold">{company}</div><div className="text-sm text-[#555]">Serviços de Construção Civil e Elétrica</div></div>
          <div className="text-right"><div className="font-heading text-xl font-bold">PROPOSTA COMERCIAL</div><div className="font-mono text-sm" data-testid="proposal-number">{q.number}</div><div className="text-sm text-[#555]">Emitida em {dateBR(q.created_at)}</div></div>
        </div>
        <div className="grid grid-cols-2 gap-6 mt-6 text-sm">
          <div><div className="text-xs font-bold uppercase text-[#777]">Cliente</div><div className="font-semibold">{c?.name ?? "—"}</div><div>{c?.doc}</div><div>{c?.phone}</div><div>{c?.email}</div><div>{c?.address}</div></div>
          <div><div className="text-xs font-bold uppercase text-[#777]">Serviço</div><div className="font-semibold">{q.title}</div><div>Categoria: {q.category}</div><div>Validade: {dateBR(q.valid_until)}</div></div>
        </div>
        {q.scope && <div className="mt-6"><div className="text-xs font-bold uppercase text-[#777] mb-1">Escopo</div><p className="text-sm whitespace-pre-line">{q.scope}</p></div>}
        <table className="w-full mt-6 text-sm border-collapse">
          <thead><tr className="bg-[#F1F3F5] text-left"><th className="p-2">Descrição</th><th className="p-2">Tipo</th><th className="p-2 text-right">Qtd.</th><th className="p-2 text-right">Unit. (R$)</th><th className="p-2 text-right">Subtotal</th></tr></thead>
          <tbody>
            {q.items.map((it, i) => (
              <tr key={i} className="border-b border-[#E9ECEF]"><td className="p-2">{it.description}</td><td className="p-2 text-[#555]">{it.kind}</td><td className="p-2 text-right">{num(it.quantity)} {it.unit}</td><td className="p-2 text-right">{brl(it.unit_price)}</td><td className="p-2 text-right font-semibold">{brl(it.quantity * it.unit_price)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 ml-auto w-64 text-sm">
          <div className="flex justify-between py-1"><span>Subtotal</span><span>{brl(q.subtotal)}</span></div>
          {q.discount > 0 && <div className="flex justify-between py-1"><span>Desconto</span><span>− {brl(q.discount)}</span></div>}
          {q.extra_fees > 0 && <div className="flex justify-between py-1"><span>Taxas adicionais</span><span>+ {brl(q.extra_fees)}</span></div>}
          <div className="flex justify-between py-2 border-t-2 border-[#111] font-bold text-lg" data-testid="proposal-total"><span>Total</span><span>{brl(q.total)}</span></div>
        </div>
        {q.terms && <div className="mt-6"><div className="text-xs font-bold uppercase text-[#777] mb-1">Condições</div><p className="text-sm whitespace-pre-line">{q.terms}</p></div>}
        <div className="mt-16 grid grid-cols-2 gap-10 text-center text-sm">
          <div className="border-t border-[#111] pt-2">{company}</div><div className="border-t border-[#111] pt-2">De acordo — {c?.name ?? "Cliente"}</div>
        </div>
      </div>
    </div>
  );
}
