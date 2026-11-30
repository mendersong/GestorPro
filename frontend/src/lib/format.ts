import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, apiGet } from "@/lib/api";
import type { Client, Job, Material } from "@/lib/types";

// ---------- formatação pt-BR ----------
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = (v: number | undefined | null) => BRL.format(v ?? 0);
export const num = (v: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(v);

/** "YYYY-MM-DD..." → "DD/MM/YYYY" sem conversão de fuso. */
export function dateBR(s?: string | null): string {
  if (!s) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}
/** Data e hora 24h. Strings com fuso (UTC) são convertidas para Brasília. */
export function dateTimeBR(s?: string | null): string {
  if (!s) return "—";
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(s)) {
    return new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  }
  const t = /T(\d{2}):(\d{2})/.exec(s);
  return t ? `${dateBR(s)} ${t[1]}:${t[2]}` : dateBR(s);
}
export const timeBR = (s?: string) => (s && /T(\d{2}:\d{2})/.exec(s)?.[1]) || "";
const pad = (n: number) => String(n).padStart(2, "0");
/** Horário local do aparelho no formato do input datetime-local. */
export function nowLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const todayLocal = () => nowLocal().slice(0, 10);
export function addHours(start: string, hours: number): string {
  const d = new Date(start);
  if (isNaN(d.getTime())) return "";
  d.setMinutes(d.getMinutes() + Math.round(hours * 60));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function durationLabel(h: number): string {
  if (h >= 24 && h % 24 === 0) return `${h / 24} dia${h / 24 > 1 ? "s" : ""}`;
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return `${h}h`;
}

// ---------- constantes ----------
export const QUOTE_STATUSES = ["Rascunho", "Enviado", "Aprovado", "Recusado", "Expirado"] as const;
export const JOB_STATUSES = ["Agendado", "Em Execução", "Concluído", "Cancelado"] as const;
export const PHOTO_STAGES = ["Antes", "Durante", "Depois", "Material", "Ocorrência"] as const;
export const STAGE_LABEL: Record<string, string> = {
  Antes: "Antes", Durante: "Durante / Progresso", Depois: "Depois / Entrega", Material: "Material / Detalhe Técnico", Ocorrência: "Ocorrência",
};
export const UNITS = ["un", "m", "rolo", "cx", "kg", "saco", "l", "pç"] as const;
export const EXPENSE_CATEGORIES = ["Material Urgente", "Frete", "Combustível", "Pedágio", "Estacionamento", "Alimentação", "Ajuste na Obra", "Ferramentas", "Outros"];
export const PAYABLE_CATEGORIES = ["Materiais Elétricos", "Materiais Civis", "Mão de Obra", "Subempreiteiros", "Ferramentas", "Combustível", "Impostos", "Aluguel", "Folha de Pagamento", "Outros"];
export const PAY_METHODS = ["Pix", "Boleto", "Cartão", "Transferência", "Dinheiro"] as const;
export const MOVEMENT_TYPES = ["Entrada", "Ajuste", "Alocado", "Consumido", "Devolução"] as const;
export const MOVEMENT_LABEL: Record<string, string> = {
  Entrada: "Entrada de Estoque", Ajuste: "Ajuste Manual", Alocado: "Alocar na Obra", Consumido: "Consumido", Devolução: "Devolução ao Estoque",
};

const TONE = {
  ok: "bg-[#0D3315] text-[#7EE787] border-[#3FB950]/30",
  danger: "bg-[#3C1014] text-[#FFA198] border-[#F85149]/30",
  warn: "bg-[#3B2B00] text-[#F9E154] border-[#D29922]/30",
  info: "bg-[#0C2D4F] text-[#9CCBFF] border-[#58A6FF]/30",
  muted: "bg-[#21262D] text-[#C9D1D9] border-[#30363D]",
  civil: "bg-[#431E05] text-[#FFB380] border-[#E67E22]/30",
  eletrica: "bg-[#3A2E00] text-[#FFE66D] border-[#F1C40F]/30",
};
export const STATUS_TONE: Record<string, string> = {
  Rascunho: TONE.muted, Enviado: TONE.info, Aprovado: TONE.ok, Recusado: TONE.danger, Expirado: TONE.warn,
  Agendado: TONE.info, "Em Execução": TONE.warn, Concluído: TONE.ok, Cancelado: TONE.muted,
  Pendente: TONE.warn, Pago: TONE.ok, Atrasado: TONE.danger,
  "A Receber": TONE.info, "Recebido Parcial": TONE.warn, Recebido: TONE.ok, "Em Atraso": TONE.danger,
  Civil: TONE.civil, Elétrica: TONE.eletrica, Elétrico: TONE.eletrica, Misto: TONE.info,
  Antes: TONE.muted, Durante: TONE.info, Depois: TONE.ok, Material: TONE.eletrica, Ocorrência: TONE.danger,
  Entrada: TONE.ok, Ajuste: TONE.muted, Alocado: TONE.info, Consumido: TONE.warn, Devolução: TONE.civil,
};
export const CAT_COLOR: Record<string, string> = { Civil: "#E67E22", Elétrica: "#F1C40F", Misto: "#58A6FF" };

// ---------- dados ----------
export function useList<T>(key: string, path?: string) {
  return useQuery({ queryKey: [key, path ?? ""], queryFn: () => apiGet<T[]>(path ?? `/${key}`) });
}
export const useClients = () => useList<Client>("clients");
export const useJobs = () => useList<Job>("jobs");
export const useMaterials = () => useList<Material>("materials");

export function errMsg(e: unknown): string {
  if (e instanceof ApiError) {
    const d = (e.body as { detail?: unknown } | null)?.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) return "Verifique os campos obrigatórios.";
    return `Erro ${e.status}`;
  }
  return "Sem conexão com o servidor.";
}

/** Mutation genérica: executa a ação, invalida todas as consultas e mostra toast. */
export function useAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => qc.invalidateQueries(),
    onError: (e) => toast.error(errMsg(e)),
  });
}

export function lookup<T extends { id: string }>(list: T[] | undefined): Record<string, T> {
  const m: Record<string, T> = {};
  for (const x of list ?? []) m[x.id] = x;
  return m;
}
