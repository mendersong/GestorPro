// Hand-written mirrors of backend/models/schemas.py (+ routers/business.py response models).
export type Category = "Civil" | "Elétrica" | "Misto";

export interface ClientIn {
  name: string; doc: string; phone: string; email: string; address: string; notes: string; rating: number;
}
export interface Client extends ClientIn { id: string; created_at: string }

export type QuoteStatus = "Rascunho" | "Enviado" | "Aprovado" | "Recusado" | "Expirado";
export interface QuoteItem {
  description: string; kind: "Material" | "Mão de Obra" | "Serviço"; quantity: number; unit: string;
  unit_price: number; material_id: string | null;
}
export interface QuoteIn {
  client_id: string; title: string; category: Category; scope: string; items: QuoteItem[];
  discount: number; extra_fees: number; valid_until: string; terms: string; status: QuoteStatus;
}
export interface Quote extends QuoteIn {
  id: string; number: string; subtotal: number; total: number; job_id: string | null; created_at: string;
}
export interface ConvertIn { start: string; duration_hours: number; team: string; address: string; entry_percent: number }
export interface ConvertOut { job: Job; materials_created: number; receivables_created: number }

export type JobStatus = "Agendado" | "Em Execução" | "Concluído" | "Cancelado";
export interface JobIn {
  title: string; client_id: string; quote_id: string | null; category: Category; start: string;
  duration_hours: number; end: string; team: string; address: string; status: JobStatus;
  budget: number; labor_cost: number; notes: string;
}
export interface Job extends JobIn { id: string; created_at: string }
export interface JobCost {
  job_id: string; budget: number; materials: number; labor: number; expenses: number; payables: number;
  total: number; profit: number; margin: number;
}

export type PhotoStage = "Antes" | "Durante" | "Depois" | "Material" | "Ocorrência";
export interface PhotoIn { job_id: string; stage: PhotoStage; caption: string; image: string; taken_at: string }
export interface Photo extends PhotoIn { id: string }

export type Unit = "un" | "m" | "rolo" | "cx" | "kg" | "saco" | "l" | "pç";
export interface MaterialIn {
  sku: string; name: string; category: "Elétrico" | "Civil"; unit: Unit; stock: number; min_stock: number; unit_cost: number;
}
export interface Material extends MaterialIn { id: string }
export type MovementType = "Entrada" | "Ajuste" | "Alocado" | "Consumido" | "Devolução";
export interface MovementIn { material_id: string; type: MovementType; quantity: number; job_id: string | null; note: string }
export interface Movement extends MovementIn { id: string; created_at: string }
export interface JobMaterial { id: string; job_id: string; material_id: string; required: number; reserved: number; consumed: number }
export interface JobMaterialRow extends JobMaterial {
  name: string; sku: string; unit: string; unit_cost: number; stock: number; pending: number; shortage: number;
}

export interface ExpenseIn {
  date: string; description: string; category: string; amount: number; job_id: string | null; receipt: string; note: string;
}
export interface Expense extends ExpenseIn { id: string }

export type PayableStatus = "Pendente" | "Pago" | "Atrasado";
export interface PayableIn {
  description: string; category: string; supplier: string; job_id: string | null; due_date: string; paid_date: string;
  amount: number; status: PayableStatus; notes: string; recurring: boolean; material_id: string | null; material_qty: number;
}
export interface Payable extends PayableIn { id: string; stock_applied: boolean }

export type ReceivableStatus = "A Receber" | "Recebido Parcial" | "Recebido" | "Em Atraso";
export type PayMethod = "Pix" | "Boleto" | "Cartão" | "Transferência" | "Dinheiro";
export interface ReceivableIn {
  client_id: string; job_id: string | null; quote_id: string | null; description: string; issue_date: string;
  due_date: string; received_date: string; amount: number; received_amount: number; status: ReceivableStatus; method: PayMethod;
}
export interface Receivable extends ReceivableIn { id: string }

export interface Settings {
  company_name: string; tithe_enabled: boolean; tithe_percent: number;
  tithe_basis: "bruto" | "liquido" | "selecionados"; tithe_selected_ids: string[];
}
export interface TitheAllocation { id: string; date: string; amount: number; note: string }

export interface MonthPoint { month: string; receitas: number; despesas: number }
export interface Summary {
  receivable_open: number; payable_open: number; received_total: number; paid_total: number; expenses_total: number;
  job_costs_total: number; quotes_open_value: number; quotes_open_count: number; cash_balance: number;
  estimated_profit: number; profit_margin: number; tithe_enabled: boolean; tithe_percent: number; tithe_basis: string;
  tithe_base: number; tithe_due: number; tithe_allocated: number; tithe_pending: number; low_stock: Material[];
  recent_photos: Photo[]; upcoming_jobs: Job[]; overdue_payables: Payable[]; overdue_receivables: Receivable[];
  monthly: MonthPoint[]; today: string;
}
export interface ClientOverview {
  client: Client; quotes: Quote[]; jobs: Job[]; receivables: Receivable[]; balance_open: number; total_received: number;
}
