import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Mail, MapPin, MessageCircle, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Chips, Empty, Field, NSelect, PageHeader, Panel, Pill, SearchBox, SectionTitle, Stars, TArea, TInput } from "@/components/common";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { brl, dateBR, useAction, useClients } from "@/lib/format";
import type { Client, ClientIn, ClientOverview } from "@/lib/types";

const EMPTY: ClientIn = { name: "", doc: "", phone: "", email: "", address: "", notes: "", rating: 3 };
const wa = (p: string) => `https://wa.me/55${p.replace(/\D/g, "")}`;

export default function Clientes() {
  const { data: clients } = useClients();
  const act = useAction();
  const [q, setQ] = useState("");
  const [minStars, setMinStars] = useState("");
  const [sort, setSort] = useState("rating-desc");
  const [form, setForm] = useState<{ open: boolean; c?: Client }>({ open: false });
  const [detail, setDetail] = useState<string | null>(null);

  const list = (clients ?? [])
    .filter((c) => (!minStars || c.rating >= Number(minStars)) && (!q || `${c.name} ${c.doc} ${c.phone} ${c.email}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => sort === "rating-desc" ? b.rating - a.rating || a.name.localeCompare(b.name) : sort === "rating-asc" ? a.rating - b.rating : a.name.localeCompare(b.name));
  const rate = (c: Client, rating: number) => { const { id: _i, created_at: _c, ...rest } = c; act.mutate(() => apiPut(`/clients/${c.id}`, { ...rest, rating }), { onSuccess: () => toast.success(`${c.name}: ${rating} estrela(s)`) }); };

  return (
    <div>
      <PageHeader title="Clientes" subtitle="Cadastro, histórico e classificação de 1 a 5 estrelas"
        actions={<Button className="h-12 font-bold" onClick={() => setForm({ open: true })} data-testid="clients-new-btn"><Plus className="size-4" /> Novo cliente</Button>} />
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <SearchBox testid="clients-search" value={q} onChange={setQ} placeholder="Buscar nome, CPF/CNPJ, telefone..." />
          <NSelect testid="clients-sort" value={sort} onChange={setSort} className="sm:max-w-[240px]" options={[{ value: "rating-desc", label: "Maior classificação" }, { value: "rating-asc", label: "Menor classificação" }, { value: "name", label: "Nome (A–Z)" }]} />
        </div>
        <Chips testid="clients-filter-stars" value={minStars} onChange={setMinStars} options={[{ value: "", label: "Todas" }, ...[5, 4, 3, 2].map((n) => ({ value: String(n), label: `${n}★${n < 5 ? " ou mais" : ""}` }))]} />
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3" data-testid="clients-list">
        {list.map((c) => (
          <div key={c.id} role="button" tabIndex={0} onClick={() => setDetail(c.id)} onKeyDown={(e) => e.key === "Enter" && setDetail(c.id)} data-testid={`client-card-${c.id}`}
            className="rounded-2xl border border-line bg-panel p-4 flex flex-col gap-2 cursor-pointer hover:border-amber/50 transition-colors duration-150 animate-rise">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="font-heading font-bold truncate">{c.name}</div><div className="text-xs font-mono text-muted-foreground">{c.doc || "Sem CPF/CNPJ"}</div></div>
              <Stars testid={`client-rating-${c.id}`} value={c.rating} onChange={(v) => rate(c, v)} />
            </div>
            <div className="text-sm text-muted-foreground flex items-center gap-1.5"><Phone className="size-3.5" />{c.phone || "—"}</div>
            <div className="text-sm text-muted-foreground flex items-center gap-1.5 truncate"><MapPin className="size-3.5 shrink-0" />{c.address || "—"}</div>
            {c.phone && <a href={wa(c.phone)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="mt-1 h-10 rounded-xl bg-[#25D366]/15 text-[#25D366] text-sm font-semibold flex items-center justify-center gap-2" data-testid={`client-whatsapp-${c.id}`}><MessageCircle className="size-4" /> WhatsApp</a>}
          </div>
        ))}
        {clients && !list.length && <Empty text="Nenhum cliente encontrado." testid="clients-empty" />}
      </div>
      <ClientForm open={form.open} c={form.c} onOpenChange={(v) => setForm({ ...form, open: v })} />
      <ClientDetail id={detail} onClose={() => setDetail(null)} onEdit={(c) => { setDetail(null); setForm({ open: true, c }); }}
        onDelete={(c) => confirm(`Excluir ${c.name}?`) && act.mutate(() => apiDelete(`/clients/${c.id}`), { onSuccess: () => { toast.success("Cliente excluído"); setDetail(null); } })} onRate={rate} />
    </div>
  );
}

function ClientDetail({ id, onClose, onEdit, onDelete, onRate }: { id: string | null; onClose: () => void; onEdit: (c: Client) => void; onDelete: (c: Client) => void; onRate: (c: Client, r: number) => void }) {
  const { data: o } = useQuery({ queryKey: ["clients", "overview", id], queryFn: () => apiGet<ClientOverview>(`/clients/${id}/overview`), enabled: !!id });
  const c = o?.client;
  return (
    <Sheet open={!!id} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg bg-panel border-line overflow-y-auto" data-testid="client-detail-sheet">
        <SheetHeader><SheetTitle className="font-heading text-xl">{c?.name ?? "Cliente"}</SheetTitle></SheetHeader>
        {c && o && (
          <div className="flex flex-col gap-4 px-4 pb-8">
            <Stars testid="client-detail-rating" value={c.rating} size={26} onChange={(v) => onRate(c, v)} />
            <div className="grid gap-1.5 text-sm">
              <div className="font-mono text-muted-foreground">{c.doc}</div>
              {c.phone && <a href={`tel:${c.phone}`} className="flex items-center gap-2"><Phone className="size-4 text-amber" />{c.phone}</a>}
              {c.email && <a href={`mailto:${c.email}`} className="flex items-center gap-2"><Mail className="size-4 text-amber" />{c.email}</a>}
              {c.address && <div className="flex items-center gap-2"><MapPin className="size-4 text-amber" />{c.address}</div>}
              {c.notes && <p className="text-muted-foreground mt-1">{c.notes}</p>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Panel className="p-3"><div className="text-xs text-muted-foreground">Saldo em aberto</div><div className="font-mono font-bold text-amber" data-testid="client-detail-balance">{brl(o.balance_open)}</div></Panel>
              <Panel className="p-3"><div className="text-xs text-muted-foreground">Total recebido</div><div className="font-mono font-bold text-[#3FB950]">{brl(o.total_received)}</div></Panel>
            </div>
            <div><SectionTitle>Orçamentos ({o.quotes.length})</SectionTitle>
              {o.quotes.map((q) => <Link key={q.id} to={`/orcamentos/${q.id}`} className="flex justify-between gap-2 py-2 border-b border-line text-sm" data-testid={`client-detail-quote-${q.id}`}><span className="truncate">{q.number} · {q.title}</span><span className="flex items-center gap-2 shrink-0"><span className="font-mono">{brl(q.total)}</span><Pill s={q.status} /></span></Link>)}
              {!o.quotes.length && <Empty text="Nenhum orçamento." />}
            </div>
            <div><SectionTitle>Obras ({o.jobs.length})</SectionTitle>
              {o.jobs.map((j) => <Link key={j.id} to={`/obras/${j.id}`} className="flex justify-between gap-2 py-2 border-b border-line text-sm" data-testid={`client-detail-job-${j.id}`}><span className="truncate">{j.title}</span><span className="flex items-center gap-2 shrink-0"><span className="text-xs text-muted-foreground">{dateBR(j.start)}</span><Pill s={j.status} /></span></Link>)}
              {!o.jobs.length && <Empty text="Nenhuma obra." />}
            </div>
            <div><SectionTitle>Financeiro ({o.receivables.length})</SectionTitle>
              {o.receivables.map((r) => <div key={r.id} className="flex justify-between gap-2 py-2 border-b border-line text-sm"><span className="truncate">{r.description}</span><span className="flex items-center gap-2 shrink-0"><span className="font-mono">{brl(r.amount)}</span><Pill s={r.status} /></span></div>)}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="h-12 flex-1" onClick={() => onEdit(c)} data-testid="client-detail-edit"><Pencil className="size-4" /> Editar</Button>
              <Button variant="ghost" className="h-12 text-[#FF7B72]" onClick={() => onDelete(c)} data-testid="client-detail-delete"><Trash2 className="size-4" /> Excluir</Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ClientForm({ open, c, onOpenChange }: { open: boolean; c?: Client; onOpenChange: (v: boolean) => void }) {
  const [f, setF] = useState<ClientIn>(EMPTY);
  const act = useAction();
  useEffect(() => { if (open) { if (c) { const { id: _i, created_at: _c, ...rest } = c; setF(rest); } else setF(EMPTY); } }, [open, c]);
  const save = () => {
    if (!f.name.trim()) { toast.error("Informe o nome do cliente."); return; }
    act.mutate(() => (c ? apiPut(`/clients/${c.id}`, f) : apiPost("/clients", f)), { onSuccess: () => { toast.success("Cliente salvo"); onOpenChange(false); } });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-panel border-line max-h-[92vh] overflow-y-auto sm:max-w-xl" data-testid="client-form-dialog">
        <DialogHeader><DialogTitle className="font-heading text-xl">{c ? "Editar cliente" : "Novo cliente"}</DialogTitle></DialogHeader>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Nome / empresa" className="sm:col-span-2"><TInput data-testid="client-form-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="CPF / CNPJ"><TInput data-testid="client-form-doc" inputMode="numeric" value={f.doc} onChange={(e) => setF({ ...f, doc: e.target.value })} placeholder="000.000.000-00" /></Field>
          <Field label="Telefone / WhatsApp"><TInput data-testid="client-form-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="(11) 99999-9999" /></Field>
          <Field label="E-mail" className="sm:col-span-2"><TInput data-testid="client-form-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Endereço" className="sm:col-span-2"><TInput data-testid="client-form-address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Classificação" className="sm:col-span-2"><Stars testid="client-form-rating" value={f.rating} size={28} onChange={(v) => setF({ ...f, rating: v })} /></Field>
          <Field label="Observações" className="sm:col-span-2"><TArea data-testid="client-form-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="h-12 font-bold" onClick={save} disabled={act.isPending} data-testid="client-form-submit">Salvar cliente</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
