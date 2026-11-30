"""Business routes: CRUD collections + workflow actions (convert quote, stock movements,
pay/receive, job costing, tithe and the dashboard summary)."""
from datetime import date, datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from clerk_auth import require_user
from lib.dates import today_iso
from lib.db import db
from models.schemas import (
    Client, ClientIn, ConvertIn, Expense, ExpenseIn, Job, JobCost, JobIn, JobMaterial,
    JobMaterialIn, Material, MaterialIn, MonthPoint, Movement, MovementIn, Payable, PayableIn,
    PayIn, Photo, PhotoIn, Quote, QuoteIn, Receivable, ReceivableIn, ReceiveIn, Settings,
    Summary, TitheAllocation, TitheAllocationIn,
)
from routers.crud import register_crud

TZ = "America/Sao_Paulo"
router = APIRouter(dependencies=[Depends(require_user)])


def today() -> str:
    return today_iso(TZ)


def calc_end(start: str, hours: float) -> str:
    try:
        return (datetime.fromisoformat(start) + timedelta(hours=hours or 0)).strftime("%Y-%m-%dT%H:%M")
    except ValueError:
        return ""


# ---------- read-time status ----------
def payable_status(d: dict) -> dict:
    if d.get("status") != "Pago" and d.get("due_date", "9999") < today():
        d["status"] = "Atrasado"
    elif d.get("status") == "Atrasado" and d.get("due_date", "") >= today():
        d["status"] = "Pendente"
    return d


def receivable_status(d: dict) -> dict:
    got, amt = d.get("received_amount", 0), d.get("amount", 0)
    if got >= amt - 0.001:
        d["status"] = "Recebido"
    elif d.get("due_date", "9999") < today():
        d["status"] = "Em Atraso"
    else:
        d["status"] = "Recebido Parcial" if got > 0 else "A Receber"
    return d


# ---------- prepare hooks ----------
def quote_totals(data: dict) -> dict:
    sub = sum(float(i["quantity"]) * float(i["unit_price"]) for i in data.get("items", []))
    data["subtotal"] = round(sub, 2)
    data["total"] = round(sub - float(data.get("discount", 0)) + float(data.get("extra_fees", 0)), 2)
    return data


async def next_quote_number() -> str:
    year = date.today().year
    n = await db.quotes.count_documents({}) + 1
    while await db.quotes.find_one({"number": f"ORC-{year}-{n:03d}"}):
        n += 1
    return f"ORC-{year}-{n:03d}"


async def prep_quote(data: dict, existing: Optional[dict]) -> dict:
    data = quote_totals(data)
    if not existing:
        data["number"] = await next_quote_number()
    return data


async def prep_job(data: dict, existing: Optional[dict]) -> dict:
    if data.get("start") and not data.get("end"):
        data["end"] = calc_end(data["start"], data.get("duration_hours", 0))
    return data


async def del_job(id: str):
    await db.photos.delete_many({"job_id": id})
    await db.job_materials.delete_many({"job_id": id})


register_crud(router, "clients", "clients", ClientIn, Client, sort=("name", 1))
register_crud(router, "quotes", "quotes", QuoteIn, Quote, sort=("created_at", -1), prepare=prep_quote)
register_crud(router, "jobs", "jobs", JobIn, Job, sort=("start", 1), prepare=prep_job, on_delete=del_job)
register_crud(router, "materials", "materials", MaterialIn, Material, sort=("name", 1))
register_crud(router, "expenses", "expenses", ExpenseIn, Expense, sort=("date", -1))
register_crud(router, "payables", "payables", PayableIn, Payable, sort=("due_date", 1), on_read=payable_status)
register_crud(router, "receivables", "receivables", ReceivableIn, Receivable, sort=("due_date", 1), on_read=receivable_status)
register_crud(router, "tithe-allocations", "tithe_allocations", TitheAllocationIn, TitheAllocation, sort=("date", -1))


# ---------- Clientes: histórico ----------
class ClientOverview(BaseModel):
    client: Client
    quotes: List[Quote]
    jobs: List[Job]
    receivables: List[Receivable]
    balance_open: float
    total_received: float


@router.get("/clients/{id}/overview", response_model=ClientOverview)
async def client_overview(id: str):
    c = await db.clients.find_one({"id": id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    quotes = await db.quotes.find({"client_id": id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    jobs = await db.jobs.find({"client_id": id}, {"_id": 0}).sort("start", -1).to_list(500)
    recs = [receivable_status(r) for r in await db.receivables.find({"client_id": id}, {"_id": 0}).to_list(500)]
    return ClientOverview(
        client=Client(**c), quotes=[Quote(**q) for q in quotes], jobs=[Job(**j) for j in jobs],
        receivables=[Receivable(**r) for r in recs],
        balance_open=round(sum(r["amount"] - r["received_amount"] for r in recs), 2),
        total_received=round(sum(r["received_amount"] for r in recs), 2),
    )


# ---------- Orçamentos: duplicar / converter ----------
@router.post("/quotes/{id}/duplicate", response_model=Quote)
async def duplicate_quote(id: str):
    q = await db.quotes.find_one({"id": id}, {"_id": 0})
    if not q:
        raise HTTPException(status_code=404, detail="Orçamento não encontrado")
    data = QuoteIn(**q).model_dump()
    data.update(status="Rascunho", title=f"{q['title']} (cópia)")
    obj = Quote(**await prep_quote(data, None))
    await db.quotes.insert_one(obj.model_dump())
    return obj


class ConvertOut(BaseModel):
    job: Job
    materials_created: int
    receivables_created: int


@router.post("/quotes/{id}/convert", response_model=ConvertOut)
async def convert_quote(id: str, body: ConvertIn):
    q = await db.quotes.find_one({"id": id}, {"_id": 0})
    if not q:
        raise HTTPException(status_code=404, detail="Orçamento não encontrado")
    if q.get("job_id"):
        raise HTTPException(status_code=409, detail="Orçamento já convertido em obra")
    if q["status"] in ("Recusado", "Expirado"):
        raise HTTPException(status_code=400, detail="Orçamento recusado/expirado não pode ser convertido")
    client = await db.clients.find_one({"id": q["client_id"]}, {"_id": 0}) or {}
    job = Job(
        title=q["title"], client_id=q["client_id"], quote_id=id,
        category=q["category"], start=body.start, duration_hours=body.duration_hours,
        end=calc_end(body.start, body.duration_hours), team=body.team,
        address=body.address or client.get("address", ""), budget=q["total"],
        notes=q.get("scope", ""),
    )
    await db.jobs.insert_one(job.model_dump())
    mats = 0
    for it in q.get("items", []):
        if it.get("material_id"):
            await db.job_materials.insert_one(
                JobMaterial(job_id=job.id, material_id=it["material_id"], required=it["quantity"]).model_dump())
            mats += 1
    start_day = body.start[:10]
    end_day = (job.end or body.start)[:10]
    pct = max(0, min(100, body.entry_percent))
    parts = [("Entrada", pct), ("Saldo na conclusão", 100 - pct)] if 0 < pct < 100 else [("Parcela única", 100)]
    recs = 0
    for i, (label, p) in enumerate(parts):
        amount = round(q["total"] * p / 100, 2)
        if amount <= 0:
            continue
        r = Receivable(
            client_id=q["client_id"], job_id=job.id, quote_id=id,
            description=f"{q['number']} - {label} ({p:.0f}%)", issue_date=today(),
            due_date=start_day if i == 0 and len(parts) > 1 else end_day, amount=amount,
        )
        await db.receivables.insert_one(r.model_dump())
        recs += 1
    await db.quotes.update_one({"id": id}, {"$set": {"status": "Aprovado", "job_id": job.id}})
    return ConvertOut(job=job, materials_created=mats, receivables_created=recs)


# ---------- Fotos ----------
@router.get("/photos", response_model=List[Photo])
async def list_photos(job_id: Optional[str] = None, stage: Optional[str] = None):
    f: dict = {}
    if job_id:
        f["job_id"] = job_id
    if stage:
        f["stage"] = stage
    docs = await db.photos.find(f, {"_id": 0}).sort("taken_at", -1).to_list(1000)
    return [Photo(**d) for d in docs]


@router.post("/photos", response_model=Photo)
async def create_photo(body: PhotoIn):
    if not await db.jobs.find_one({"id": body.job_id}):
        raise HTTPException(status_code=404, detail="Obra não encontrada")
    if len(body.image) > 4_000_000:
        raise HTTPException(status_code=413, detail="Imagem muito grande")
    p = Photo(**body.model_dump())
    await db.photos.insert_one(p.model_dump())
    return p


@router.delete("/photos/{id}")
async def delete_photo(id: str):
    if (await db.photos.delete_one({"id": id})).deleted_count == 0:
        raise HTTPException(status_code=404, detail="Foto não encontrada")
    return {"ok": True}


# ---------- Estoque / materiais por obra ----------
class JobMaterialRow(JobMaterial):
    name: str
    sku: str
    unit: str
    unit_cost: float
    stock: float
    pending: float
    shortage: float


async def get_or_create_jm(job_id: str, material_id: str) -> dict:
    jm = await db.job_materials.find_one({"job_id": job_id, "material_id": material_id}, {"_id": 0})
    if not jm:
        jm = JobMaterial(job_id=job_id, material_id=material_id).model_dump()
        await db.job_materials.insert_one(dict(jm))
    return jm


@router.get("/jobs/{id}/materials", response_model=List[JobMaterialRow])
async def job_materials(id: str):
    rows = await db.job_materials.find({"job_id": id}, {"_id": 0}).to_list(500)
    mats = {m["id"]: m for m in await db.materials.find({}, {"_id": 0}).to_list(5000)}
    out = []
    for r in rows:
        m = mats.get(r["material_id"])
        if not m:
            continue
        pending = max(0.0, r["required"] - r["reserved"] - r["consumed"])
        out.append(JobMaterialRow(**r, name=m["name"], sku=m["sku"], unit=m["unit"], unit_cost=m["unit_cost"],
                                  stock=m["stock"], pending=pending, shortage=max(0.0, pending - m["stock"])))
    return out


@router.post("/job-materials", response_model=JobMaterial)
async def upsert_job_material(body: JobMaterialIn):
    if not await db.materials.find_one({"id": body.material_id}):
        raise HTTPException(status_code=404, detail="Material não encontrado")
    jm = await get_or_create_jm(body.job_id, body.material_id)
    await db.job_materials.update_one({"id": jm["id"]}, {"$set": {"required": body.required}})
    jm["required"] = body.required
    return JobMaterial(**jm)


@router.delete("/job-materials/{id}")
async def delete_job_material(id: str):
    jm = await db.job_materials.find_one({"id": id})
    if not jm:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    if jm["reserved"] > 0:
        raise HTTPException(status_code=400, detail="Devolva o material reservado antes de remover")
    await db.job_materials.delete_one({"id": id})
    return {"ok": True}


@router.post("/job-materials/{id}/purchase", response_model=Payable)
async def purchase_shortage(id: str):
    jm = await db.job_materials.find_one({"id": id}, {"_id": 0})
    if not jm:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    m = await db.materials.find_one({"id": jm["material_id"]}, {"_id": 0})
    pending = max(0.0, jm["required"] - jm["reserved"] - jm["consumed"])
    qty = max(pending - m["stock"], 0) or pending
    if qty <= 0:
        raise HTTPException(status_code=400, detail="Nada a comprar para este item")
    p = Payable(
        description=f"Compra: {m['name']} ({qty:g} {m['unit']})",
        category="Materiais Elétricos" if m["category"] == "Elétrico" else "Materiais Civis",
        job_id=jm["job_id"], due_date=(date.fromisoformat(today()) + timedelta(days=7)).isoformat(),
        amount=round(max(qty * m["unit_cost"], 0.01), 2), material_id=m["id"], material_qty=qty,
        notes="Gerado automaticamente pela falta de material na obra",
    )
    await db.payables.insert_one(p.model_dump())
    return p


@router.get("/movements", response_model=List[Movement])
async def list_movements(material_id: Optional[str] = None, job_id: Optional[str] = None):
    f: dict = {}
    if material_id:
        f["material_id"] = material_id
    if job_id:
        f["job_id"] = job_id
    docs = await db.movements.find(f, {"_id": 0}).sort("created_at", -1).to_list(300)
    return [Movement(**d) for d in docs]


async def apply_movement(body: MovementIn) -> Movement:
    m = await db.materials.find_one({"id": body.material_id}, {"_id": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Material não encontrado")
    q, stock = body.quantity, m["stock"]
    if body.type != "Ajuste" and q <= 0:
        raise HTTPException(status_code=400, detail="Quantidade deve ser maior que zero")
    jm: dict = {"reserved": 0.0}
    if body.type in ("Alocado", "Consumido", "Devolução"):
        if not body.job_id or not await db.jobs.find_one({"id": body.job_id}):
            raise HTTPException(status_code=400, detail="Selecione uma obra válida")
        jm = await db.job_materials.find_one({"job_id": body.job_id, "material_id": body.material_id}, {"_id": 0}) or jm
    elif body.job_id and not await db.jobs.find_one({"id": body.job_id}):
        body.job_id = None
    inc: dict = {}
    if body.type == "Entrada":
        stock += q
    elif body.type == "Ajuste":
        if stock + q < 0:
            raise HTTPException(status_code=400, detail="Ajuste deixaria o estoque negativo")
        stock += q
    elif body.type == "Alocado":
        if q > stock:
            raise HTTPException(status_code=400, detail=f"Estoque insuficiente ({stock:g} {m['unit']} disponível)")
        stock -= q
        inc = {"reserved": q}
    elif body.type == "Consumido":
        take = min(q, jm["reserved"])
        rest = q - take
        if rest > stock:
            raise HTTPException(status_code=400, detail="Estoque insuficiente para consumo")
        stock -= rest
        inc = {"reserved": -take, "consumed": q}
    elif body.type == "Devolução":
        if q > jm["reserved"]:
            raise HTTPException(status_code=400, detail=f"Só há {jm['reserved']:g} {m['unit']} reservado nesta obra")
        stock += q
        inc = {"reserved": -q}
    if inc:
        row = await get_or_create_jm(body.job_id, body.material_id)
        await db.job_materials.update_one({"id": row["id"]}, {"$inc": inc})
    await db.materials.update_one({"id": m["id"]}, {"$set": {"stock": round(stock, 3)}})
    mv = Movement(**body.model_dump())
    await db.movements.insert_one(mv.model_dump())
    return mv


@router.post("/movements", response_model=Movement)
async def create_movement(body: MovementIn):
    return await apply_movement(body)


# ---------- Contas: pagar / receber ----------
@router.post("/payables/{id}/pay", response_model=Payable)
async def pay_payable(id: str, body: PayIn):
    p = await db.payables.find_one({"id": id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Conta não encontrada")
    upd = {"status": "Pago", "paid_date": body.paid_date or today()}
    if body.apply_stock and p.get("material_id") and p.get("material_qty", 0) > 0 and not p.get("stock_applied"):
        await apply_movement(MovementIn(material_id=p["material_id"], type="Entrada", quantity=p["material_qty"],
                                        note=f"Entrada via conta a pagar: {p['description']}"))
        upd["stock_applied"] = True
    await db.payables.update_one({"id": id}, {"$set": upd})
    return Payable(**payable_status({**p, **upd}))


@router.post("/receivables/{id}/receive", response_model=Receivable)
async def receive(id: str, body: ReceiveIn):
    r = await db.receivables.find_one({"id": id}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="Conta não encontrada")
    got = round(min(r["amount"], r["received_amount"] + body.amount), 2)
    upd = {"received_amount": got, "received_date": body.received_date or today()}
    if body.method:
        upd["method"] = body.method
    await db.receivables.update_one({"id": id}, {"$set": upd})
    return Receivable(**receivable_status({**r, **upd}))


# ---------- Custos por obra ----------
async def compute_costs() -> dict:
    jobs = await db.jobs.find({}, {"_id": 0}).to_list(5000)
    mats = {m["id"]: m for m in await db.materials.find({}, {"_id": 0}).to_list(5000)}
    jms = await db.job_materials.find({}, {"_id": 0}).to_list(20000)
    exps = await db.expenses.find({"job_id": {"$ne": None}}, {"_id": 0, "job_id": 1, "amount": 1}).to_list(20000)
    pays = await db.payables.find({"job_id": {"$ne": None}}, {"_id": 0}).to_list(20000)
    out = {}
    for j in jobs:
        jid = j["id"]
        mat = sum((r["reserved"] + r["consumed"]) * mats.get(r["material_id"], {}).get("unit_cost", 0)
                  for r in jms if r["job_id"] == jid)
        exp = sum(e["amount"] for e in exps if e["job_id"] == jid)
        pay = sum(p["amount"] for p in pays if p["job_id"] == jid and not p.get("stock_applied"))
        total = mat + j.get("labor_cost", 0) + exp + pay
        profit = j.get("budget", 0) - total
        out[jid] = JobCost(
            job_id=jid, budget=j.get("budget", 0), materials=round(mat, 2), labor=j.get("labor_cost", 0),
            expenses=round(exp, 2), payables=round(pay, 2), total=round(total, 2), profit=round(profit, 2),
            margin=round(profit / j["budget"] * 100, 1) if j.get("budget") else 0,
        )
    return {"costs": out, "jobs": jobs}


@router.get("/job-costs", response_model=List[JobCost])
async def job_costs():
    return list((await compute_costs())["costs"].values())


# ---------- Configurações ----------
async def get_settings_doc() -> Settings:
    doc = await db.settings.find_one({"id": "main"}, {"_id": 0, "id": 0})
    return Settings(**(doc or {}))


@router.get("/settings", response_model=Settings)
async def get_settings():
    return await get_settings_doc()


@router.put("/settings", response_model=Settings)
async def put_settings(body: Settings):
    await db.settings.update_one({"id": "main"}, {"$set": body.model_dump()}, upsert=True)
    return body


# ---------- Resumo (Painel + Finanças) ----------
MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]


@router.get("/summary", response_model=Summary)
async def summary():
    t = today()
    recs = [receivable_status(r) for r in await db.receivables.find({}, {"_id": 0}).to_list(20000)]
    pays = [payable_status(p) for p in await db.payables.find({}, {"_id": 0}).to_list(20000)]
    exps = await db.expenses.find({}, {"_id": 0, "receipt": 0}).to_list(20000)
    quotes = await db.quotes.find({"status": {"$in": ["Enviado", "Aprovado"]}}, {"_id": 0, "total": 1}).to_list(5000)
    st = await get_settings_doc()
    c = await compute_costs()

    receivable_open = sum(r["amount"] - r["received_amount"] for r in recs)
    received = sum(r["received_amount"] for r in recs)
    payable_open = sum(p["amount"] for p in pays if p["status"] != "Pago")
    paid = sum(p["amount"] for p in pays if p["status"] == "Pago")
    exp_total = sum(e["amount"] for e in exps)
    cash = received - paid - exp_total
    revenue = received + receivable_open
    profit = revenue - (paid + payable_open + exp_total)
    job_costs = sum(v.total for jid, v in c["costs"].items()
                    if next((j for j in c["jobs"] if j["id"] == jid), {}).get("status") != "Cancelado")

    if st.tithe_basis == "liquido":
        base = max(0.0, cash)
    elif st.tithe_basis == "selecionados":
        base = sum(r["received_amount"] for r in recs if r["id"] in st.tithe_selected_ids)
    else:
        base = received
    allocated = sum(a["amount"] for a in await db.tithe_allocations.find({}, {"_id": 0}).to_list(5000))
    due = base * st.tithe_percent / 100 if st.tithe_enabled else 0

    # últimos 6 meses
    d0 = date.fromisoformat(t)
    months = []
    y, m = d0.year, d0.month
    for _ in range(6):
        months.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    months.reverse()
    monthly = []
    for ym in months:
        rv = sum(r["received_amount"] for r in recs if (r.get("received_date") or "")[:7] == ym)
        dp = sum(p["amount"] for p in pays if p["status"] == "Pago" and (p.get("paid_date") or "")[:7] == ym)
        dp += sum(e["amount"] for e in exps if (e.get("date") or "")[:7] == ym)
        monthly.append(MonthPoint(month=f"{MESES[int(ym[5:]) - 1]}/{ym[2:4]}", receitas=round(rv, 2), despesas=round(dp, 2)))

    soon = (d0 + timedelta(days=7)).isoformat()
    low = await db.materials.find({"$expr": {"$lte": ["$stock", "$min_stock"]}}, {"_id": 0}).to_list(100)
    photos = await db.photos.find({}, {"_id": 0}).sort("taken_at", -1).to_list(8)
    upcoming = sorted([j for j in c["jobs"] if j["status"] in ("Agendado", "Em Execução") and (j.get("end") or j.get("start") or "")[:10] >= t],
                      key=lambda j: j.get("start", ""))[:6]

    return Summary(
        receivable_open=round(receivable_open, 2), payable_open=round(payable_open, 2),
        received_total=round(received, 2), paid_total=round(paid, 2), expenses_total=round(exp_total, 2),
        job_costs_total=round(job_costs, 2), quotes_open_value=round(sum(q.get("total", 0) for q in quotes), 2),
        quotes_open_count=len(quotes), cash_balance=round(cash, 2), estimated_profit=round(profit, 2),
        profit_margin=round(profit / revenue * 100, 1) if revenue else 0,
        tithe_enabled=st.tithe_enabled, tithe_percent=st.tithe_percent, tithe_basis=st.tithe_basis,
        tithe_base=round(base, 2), tithe_due=round(due, 2), tithe_allocated=round(allocated, 2),
        tithe_pending=round(max(0.0, due - allocated), 2) if st.tithe_enabled else 0,
        low_stock=[Material(**x) for x in low], recent_photos=[Photo(**p) for p in photos],
        upcoming_jobs=[Job(**j) for j in upcoming],
        overdue_payables=[Payable(**p) for p in pays if p["status"] != "Pago" and p["due_date"] <= soon][:8],
        overdue_receivables=[Receivable(**r) for r in recs if r["status"] != "Recebido" and r["due_date"] <= soon][:8],
        monthly=monthly, today=t,
    )
