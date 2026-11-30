"""All Pydantic models. Mirrored by hand in frontend/src/lib/types.ts — keep in sync."""
import uuid
from datetime import datetime, timezone
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


def _id() -> str:
    return str(uuid.uuid4())


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------- Clientes ----------
class ClientIn(BaseModel):
    name: str = Field(min_length=1)
    doc: str = ""
    phone: str = ""
    email: str = ""
    address: str = ""
    notes: str = ""
    rating: int = Field(default=3, ge=1, le=5)


class Client(ClientIn):
    id: str = Field(default_factory=_id)
    created_at: str = Field(default_factory=_now)


# ---------- Orçamentos ----------
QuoteStatus = Literal["Rascunho", "Enviado", "Aprovado", "Recusado", "Expirado"]


class QuoteItem(BaseModel):
    description: str
    kind: Literal["Material", "Mão de Obra", "Serviço"] = "Serviço"
    quantity: float = 1
    unit: str = "un"
    unit_price: float = 0
    material_id: Optional[str] = None


class QuoteIn(BaseModel):
    client_id: str
    title: str = Field(min_length=1)
    category: Literal["Civil", "Elétrica", "Misto"] = "Civil"
    scope: str = ""
    items: List[QuoteItem] = []
    discount: float = 0
    extra_fees: float = 0
    valid_until: str = ""
    terms: str = ""
    status: QuoteStatus = "Rascunho"


class Quote(QuoteIn):
    id: str = Field(default_factory=_id)
    number: str = ""
    subtotal: float = 0
    total: float = 0
    job_id: Optional[str] = None
    created_at: str = Field(default_factory=_now)


class ConvertIn(BaseModel):
    start: str  # YYYY-MM-DDTHH:MM (horário local)
    duration_hours: float = 8
    team: str = ""
    address: str = ""
    entry_percent: float = 50


# ---------- Obras ----------
JobStatus = Literal["Agendado", "Em Execução", "Concluído", "Cancelado"]


class JobIn(BaseModel):
    title: str = Field(min_length=1)
    client_id: str = ""
    quote_id: Optional[str] = None
    category: Literal["Civil", "Elétrica", "Misto"] = "Civil"
    start: str = ""
    duration_hours: float = 8
    end: str = ""
    team: str = ""
    address: str = ""
    status: JobStatus = "Agendado"
    budget: float = 0
    labor_cost: float = 0
    notes: str = ""


class Job(JobIn):
    id: str = Field(default_factory=_id)
    created_at: str = Field(default_factory=_now)


class JobCost(BaseModel):
    job_id: str
    budget: float
    materials: float
    labor: float
    expenses: float
    payables: float
    total: float
    profit: float
    margin: float


class PhotoIn(BaseModel):
    job_id: str
    stage: Literal["Antes", "Durante", "Depois", "Material", "Ocorrência"] = "Durante"
    caption: str = ""
    image: str  # data URL comprimida ou URL
    taken_at: str = Field(default_factory=_now)


class Photo(PhotoIn):
    id: str = Field(default_factory=_id)


# ---------- Estoque ----------
class MaterialIn(BaseModel):
    sku: str = ""
    name: str = Field(min_length=1)
    category: Literal["Elétrico", "Civil"] = "Elétrico"
    unit: Literal["un", "m", "rolo", "cx", "kg", "saco", "l", "pç"] = "un"
    stock: float = 0
    min_stock: float = 0
    unit_cost: float = 0


class Material(MaterialIn):
    id: str = Field(default_factory=_id)


MovementType = Literal["Entrada", "Ajuste", "Alocado", "Consumido", "Devolução"]


class MovementIn(BaseModel):
    material_id: str
    type: MovementType
    quantity: float
    job_id: Optional[str] = None
    note: str = ""


class Movement(MovementIn):
    id: str = Field(default_factory=_id)
    created_at: str = Field(default_factory=_now)


class JobMaterialIn(BaseModel):
    job_id: str
    material_id: str
    required: float = 0


class JobMaterial(JobMaterialIn):
    id: str = Field(default_factory=_id)
    reserved: float = 0
    consumed: float = 0


# ---------- Gastos / Contas ----------
class ExpenseIn(BaseModel):
    date: str = Field(default_factory=_now)
    description: str = ""
    category: str = "Outros"
    amount: float = Field(gt=0)
    job_id: Optional[str] = None
    receipt: str = ""
    note: str = ""


class Expense(ExpenseIn):
    id: str = Field(default_factory=_id)


class PayableIn(BaseModel):
    description: str = Field(min_length=1)
    category: str = "Materiais Elétricos"
    supplier: str = ""
    job_id: Optional[str] = None
    due_date: str
    paid_date: str = ""
    amount: float = Field(gt=0)
    status: Literal["Pendente", "Pago", "Atrasado"] = "Pendente"
    notes: str = ""
    recurring: bool = False
    material_id: Optional[str] = None
    material_qty: float = 0


class Payable(PayableIn):
    id: str = Field(default_factory=_id)
    stock_applied: bool = False


class PayIn(BaseModel):
    paid_date: str = ""
    apply_stock: bool = False


ReceivableStatus = Literal["A Receber", "Recebido Parcial", "Recebido", "Em Atraso"]


class ReceivableIn(BaseModel):
    client_id: str = ""
    job_id: Optional[str] = None
    quote_id: Optional[str] = None
    description: str = Field(min_length=1)
    issue_date: str = ""
    due_date: str
    received_date: str = ""
    amount: float = Field(gt=0)
    received_amount: float = 0
    status: ReceivableStatus = "A Receber"
    method: Literal["Pix", "Boleto", "Cartão", "Transferência", "Dinheiro"] = "Pix"


class Receivable(ReceivableIn):
    id: str = Field(default_factory=_id)


class ReceiveIn(BaseModel):
    amount: float = Field(gt=0)
    received_date: str = ""
    method: Optional[str] = None


# ---------- Configurações / Dízimo ----------
class Settings(BaseModel):
    company_name: str = "GestorPRO"
    tithe_enabled: bool = False
    tithe_percent: float = Field(default=10, ge=0, le=100)
    tithe_basis: Literal["bruto", "liquido", "selecionados"] = "bruto"
    tithe_selected_ids: List[str] = []


class TitheAllocationIn(BaseModel):
    date: str = ""
    amount: float = Field(gt=0)
    note: str = ""


class TitheAllocation(TitheAllocationIn):
    id: str = Field(default_factory=_id)


# ---------- Resumo ----------
class MonthPoint(BaseModel):
    month: str
    receitas: float
    despesas: float


class Summary(BaseModel):
    receivable_open: float
    payable_open: float
    received_total: float
    paid_total: float
    expenses_total: float
    job_costs_total: float
    quotes_open_value: float
    quotes_open_count: int
    cash_balance: float
    estimated_profit: float
    profit_margin: float
    tithe_enabled: bool
    tithe_percent: float
    tithe_basis: str
    tithe_base: float
    tithe_due: float
    tithe_allocated: float
    tithe_pending: float
    low_stock: List[Material]
    recent_photos: List[Photo]
    upcoming_jobs: List[Job]
    overdue_payables: List[Payable]
    overdue_receivables: List[Receivable]
    monthly: List[MonthPoint]
    today: str
