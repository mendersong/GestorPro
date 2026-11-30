"""Dados fictícios pt-BR. Idempotente: só insere se a base estiver vazia.
Uso: cd /app/backend && python seed.py"""
import asyncio
from datetime import date, datetime, timedelta

from lib.db import db, ensure_indexes
from models.schemas import (
    Client, Expense, Job, JobMaterial, Material, Payable, Photo, Quote, QuoteItem, Receivable, Settings,
)
from routers.business import calc_end, quote_totals

T = date.today()


def d(days: int) -> str:
    return (T + timedelta(days=days)).isoformat()


def dt(days: int, h: int = 8, mi: int = 0) -> str:
    return datetime.combine(T + timedelta(days=days), datetime.min.time()).replace(hour=h, minute=mi).strftime("%Y-%m-%dT%H:%M")


IMG = {
    "eletrica1": "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=800&q=70",
    "eletrica2": "https://images.unsplash.com/photo-1758101755915-462eddc23f57?w=800&q=70",
    "civil1": "https://images.unsplash.com/photo-1489515229412-1f3a8f08dc34?w=800&q=70",
    "civil2": "https://images.unsplash.com/photo-1487958449943-2429e8be8625?w=800&q=70",
    "civil3": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&q=70",
    "civil4": "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?w=800&q=70",
}


async def main():
    await ensure_indexes()
    if await db.clients.count_documents({}) > 0:
        print("Base já populada — nada a fazer.")
        return

    clients = [
        Client(name="Construtora Horizonte Ltda", doc="12.345.678/0001-90", phone="(11) 98765-4321", email="obras@horizonte.com.br",
               address="Av. Paulista, 1578 - Bela Vista, São Paulo/SP", rating=5, notes="Paga sempre em dia via Pix."),
        Client(name="Galpão Logístico Campinas S/A", doc="23.456.789/0001-01", phone="(19) 99123-4567", email="manutencao@galpaocps.com.br",
               address="Rod. Anhanguera, km 98 - Campinas/SP", rating=4),
        Client(name="Condomínio Residencial Jardins", doc="34.567.890/0001-12", phone="(11) 97654-3210", email="sindico@condjardins.com.br",
               address="Rua Oscar Freire, 900 - Jardins, São Paulo/SP", rating=3, notes="Aprovação depende de assembleia."),
        Client(name="Mariana Souza", doc="123.456.789-09", phone="(11) 96543-2109", email="mariana.souza@gmail.com",
               address="Rua das Acácias, 45 - Vila Mariana, São Paulo/SP", rating=5),
        Client(name="Padaria Pão Dourado ME", doc="45.678.901/0001-23", phone="(11) 95432-1098", email="contato@paodourado.com.br",
               address="Rua Augusta, 2100 - Consolação, São Paulo/SP", rating=2, notes="Histórico de atrasos no pagamento."),
    ]
    await db.clients.insert_many([c.model_dump() for c in clients])
    c = {i: x.id for i, x in enumerate(clients)}

    mats = [
        Material(sku="EL-001", name="Cabo flexível 2,5mm² azul", category="Elétrico", unit="rolo", stock=12, min_stock=5, unit_cost=189.90),
        Material(sku="EL-002", name="Cabo flexível 6mm² preto", category="Elétrico", unit="m", stock=80, min_stock=100, unit_cost=7.40),
        Material(sku="EL-003", name="Disjuntor bipolar 32A", category="Elétrico", unit="un", stock=18, min_stock=10, unit_cost=42.50),
        Material(sku="EL-004", name="Disjuntor tripolar 63A", category="Elétrico", unit="un", stock=3, min_stock=4, unit_cost=128.00),
        Material(sku="EL-005", name="Quadro de distribuição 24 disjuntores", category="Elétrico", unit="un", stock=4, min_stock=2, unit_cost=310.00),
        Material(sku="EL-006", name="Eletroduto corrugado 3/4\"", category="Elétrico", unit="rolo", stock=9, min_stock=6, unit_cost=68.00),
        Material(sku="EL-007", name="Tomada 2P+T 20A", category="Elétrico", unit="un", stock=60, min_stock=30, unit_cost=14.90),
        Material(sku="EL-008", name="Luminária LED tubular 18W", category="Elétrico", unit="un", stock=8, min_stock=20, unit_cost=36.00),
        Material(sku="CV-001", name="Cimento CP-II 50kg", category="Civil", unit="saco", stock=45, min_stock=30, unit_cost=38.90),
        Material(sku="CV-002", name="Argamassa AC-II 20kg", category="Civil", unit="saco", stock=14, min_stock=20, unit_cost=24.50),
        Material(sku="CV-003", name="Areia média lavada", category="Civil", unit="kg", stock=2500, min_stock=1000, unit_cost=0.18),
        Material(sku="CV-004", name="Bloco cerâmico 9x19x19", category="Civil", unit="un", stock=1200, min_stock=500, unit_cost=1.35),
        Material(sku="CV-005", name="Bucha e parafuso nº 8", category="Civil", unit="cx", stock=6, min_stock=5, unit_cost=29.90),
        Material(sku="CV-006", name="Tinta acrílica fosca 18L branco", category="Civil", unit="l", stock=4, min_stock=3, unit_cost=389.00),
    ]
    await db.materials.insert_many([m.model_dump() for m in mats])
    M = {m.sku: m for m in mats}

    def q(client, title, cat, items, status, disc=0, fees=0, days_valid=15, num=1):
        data = dict(client_id=c[client], title=title, category=cat, items=[i.model_dump() for i in items], discount=disc,
                    extra_fees=fees, valid_until=d(days_valid), status=status, number=f"ORC-{T.year}-{num:03d}",
                    scope=f"Execução completa de {title.lower()}, incluindo materiais, mão de obra e limpeza final.",
                    terms="Entrada de 50% na aprovação + saldo na conclusão via Pix ou boleto. Garantia de 12 meses.")
        return Quote(**quote_totals(data))

    quotes = [
        q(1, "Instalação Elétrica Trifásica Galpão Campinas", "Elétrica", [
            QuoteItem(description=M["EL-004"].name, kind="Material", quantity=6, unit="un", unit_price=175, material_id=M["EL-004"].id),
            QuoteItem(description=M["EL-002"].name, kind="Material", quantity=220, unit="m", unit_price=10.5, material_id=M["EL-002"].id),
            QuoteItem(description=M["EL-005"].name, kind="Material", quantity=2, unit="un", unit_price=420, material_id=M["EL-005"].id),
            QuoteItem(description="Mão de obra eletricista (diária)", kind="Mão de Obra", quantity=6, unit="dia", unit_price=650),
        ], "Aprovado", disc=300, num=1),
        q(0, "Reforma Comercial Av. Paulista", "Misto", [
            QuoteItem(description=M["CV-001"].name, kind="Material", quantity=30, unit="saco", unit_price=48, material_id=M["CV-001"].id),
            QuoteItem(description=M["CV-004"].name, kind="Material", quantity=800, unit="un", unit_price=1.9, material_id=M["CV-004"].id),
            QuoteItem(description=M["EL-007"].name, kind="Material", quantity=24, unit="un", unit_price=22, material_id=M["EL-007"].id),
            QuoteItem(description="Alvenaria e reboco", kind="Serviço", quantity=85, unit="m²", unit_price=68),
            QuoteItem(description="Equipe civil (diária)", kind="Mão de Obra", quantity=10, unit="dia", unit_price=900),
        ], "Aprovado", fees=250, num=2),
        q(2, "Pintura e Alvenaria Condomínio Jardins", "Civil", [
            QuoteItem(description=M["CV-006"].name, kind="Material", quantity=12, unit="l", unit_price=450, material_id=M["CV-006"].id),
            QuoteItem(description="Pintura de fachada", kind="Serviço", quantity=420, unit="m²", unit_price=32),
        ], "Enviado", num=3),
        q(4, "Troca de quadro elétrico Padaria", "Elétrica", [
            QuoteItem(description=M["EL-005"].name, kind="Material", quantity=1, unit="un", unit_price=420, material_id=M["EL-005"].id),
            QuoteItem(description=M["EL-003"].name, kind="Material", quantity=8, unit="un", unit_price=60, material_id=M["EL-003"].id),
            QuoteItem(description="Mão de obra", kind="Mão de Obra", quantity=1, unit="serv", unit_price=900),
        ], "Rascunho", num=4),
        q(3, "Iluminação LED residência", "Elétrica", [
            QuoteItem(description=M["EL-008"].name, kind="Material", quantity=14, unit="un", unit_price=55, material_id=M["EL-008"].id),
            QuoteItem(description="Instalação de luminárias", kind="Serviço", quantity=14, unit="un", unit_price=45),
        ], "Recusado", days_valid=-5, num=5),
    ]

    def job(title, client, cat, start, hours, team, status, budget, labor, quote=None):
        cl = clients[client]
        return Job(title=title, client_id=cl.id, category=cat, start=start, duration_hours=hours, end=calc_end(start, hours),
                   team=team, address=cl.address, status=status, budget=budget, labor_cost=labor, quote_id=quote.id if quote else None,
                   notes=quote.scope if quote else "")

    jobs = [
        job(quotes[0].title, 1, "Elétrica", dt(-3, 7), 72, "Equipe Elétrica A - Carlos", "Em Execução", quotes[0].total, 2800, quotes[0]),
        job(quotes[1].title, 0, "Civil", dt(2, 8), 120, "Equipe Civil B - João", "Agendado", quotes[1].total, 0, quotes[1]),
        job("Manutenção preventiva SPDA", 2, "Elétrica", dt(5, 9), 6, "Equipe Elétrica A - Carlos", "Agendado", 2400, 0),
        job("Reparo de calçada e drenagem", 3, "Civil", dt(-12, 8), 16, "Equipe Civil B - João", "Concluído", 3800, 1400),
        job("Instalação de chuveiro e tomadas", 3, "Elétrica", dt(9, 14), 4, "Técnico Rafael", "Agendado", 950, 0),
        job("Vistoria elétrica Padaria", 4, "Elétrica", dt(1, 15), 3, "Técnico Rafael", "Agendado", 450, 0),
    ]
    quotes[0].job_id, quotes[1].job_id = jobs[0].id, jobs[1].id
    await db.quotes.insert_many([x.model_dump() for x in quotes])
    await db.jobs.insert_many([j.model_dump() for j in jobs])

    jms = [
        JobMaterial(job_id=jobs[0].id, material_id=M["EL-004"].id, required=6, reserved=2, consumed=1),
        JobMaterial(job_id=jobs[0].id, material_id=M["EL-002"].id, required=220, reserved=60, consumed=40),
        JobMaterial(job_id=jobs[0].id, material_id=M["EL-005"].id, required=2, reserved=1, consumed=1),
        JobMaterial(job_id=jobs[1].id, material_id=M["CV-001"].id, required=30),
        JobMaterial(job_id=jobs[1].id, material_id=M["CV-004"].id, required=800),
        JobMaterial(job_id=jobs[1].id, material_id=M["EL-007"].id, required=24),
        JobMaterial(job_id=jobs[3].id, material_id=M["CV-001"].id, required=8, consumed=8),
    ]
    await db.job_materials.insert_many([x.model_dump() for x in jms])

    photos = [
        Photo(job_id=jobs[0].id, stage="Antes", caption="Quadro antigo sem identificação", image=IMG["eletrica2"], taken_at=dt(-3, 7, 30) + ":00"),
        Photo(job_id=jobs[0].id, stage="Durante", caption="Passagem de cabos 6mm² no eletroduto", image=IMG["eletrica1"], taken_at=dt(-1, 10, 15) + ":00"),
        Photo(job_id=jobs[3].id, stage="Antes", caption="Calçada com afundamento", image=IMG["civil3"], taken_at=dt(-12, 8, 20) + ":00"),
        Photo(job_id=jobs[3].id, stage="Depois", caption="Calçada nivelada e drenagem concluída", image=IMG["civil2"], taken_at=dt(-11, 17, 5) + ":00"),
        Photo(job_id=jobs[1].id, stage="Material", caption="Blocos cerâmicos recebidos no local", image=IMG["civil4"], taken_at=dt(0, 7, 45) + ":00"),
        Photo(job_id=jobs[0].id, stage="Ocorrência", caption="Infiltração próxima ao quadro geral", image=IMG["civil1"], taken_at=dt(0, 9, 10) + ":00"),
    ]
    await db.photos.insert_many([p.model_dump() for p in photos])

    exps = [
        Expense(date=dt(-1, 11, 20), description="Compra urgente de terminais na loja de material", category="Material Urgente", amount=87.40, job_id=jobs[0].id),
        Expense(date=dt(-1, 18, 0), description="Pedágio Bandeirantes ida e volta", category="Pedágio", amount=42.60, job_id=jobs[0].id),
        Expense(date=dt(-2, 12, 30), description="Almoço equipe", category="Alimentação", amount=156.00, job_id=jobs[0].id),
        Expense(date=dt(-11, 9, 0), description="Frete de areia extra", category="Frete", amount=220.00, job_id=jobs[3].id),
        Expense(date=dt(-20, 8, 0), description="Combustível van", category="Combustível", amount=310.00),
        Expense(date=dt(-45, 10, 0), description="Estacionamento centro", category="Estacionamento", amount=35.00),
    ]
    await db.expenses.insert_many([e.model_dump() for e in exps])

    pays = [
        Payable(description="NF 4521 - Distribuidora Elétrica Paulista", category="Materiais Elétricos", supplier="Distribuidora Elétrica Paulista", job_id=jobs[0].id, due_date=d(-2), amount=1890.00),
        Payable(description="Cimento e blocos - Depósito Central", category="Materiais Civis", supplier="Depósito Central", job_id=jobs[1].id, due_date=d(4), amount=2340.00),
        Payable(description="Subempreiteiro pintura (medição 1)", category="Mão de Obra", supplier="Pinturas Silva", due_date=d(12), amount=3200.00),
        Payable(description="Aluguel de andaimes", category="Ferramentas", supplier="Loca Equip", job_id=jobs[3].id, due_date=d(-15), paid_date=d(-14), amount=680.00, status="Pago"),
        Payable(description="Combustível frota - mês", category="Combustível", supplier="Posto Ipiranga", due_date=d(-35), paid_date=d(-35), amount=1450.00, status="Pago", recurring=True),
        Payable(description="DAS Simples Nacional", category="Impostos", supplier="Receita Federal", due_date=d(-60), paid_date=d(-60), amount=2150.00, status="Pago", recurring=True),
        Payable(description="Folha de pagamento", category="Mão de Obra", supplier="Funcionários", due_date=d(-28), paid_date=d(-28), amount=9800.00, status="Pago", recurring=True),
    ]
    await db.payables.insert_many([p.model_dump() for p in pays])

    half0 = round(quotes[0].total / 2, 2)
    half1 = round(quotes[1].total / 2, 2)
    recs = [
        Receivable(client_id=c[1], job_id=jobs[0].id, quote_id=quotes[0].id, description=f"{quotes[0].number} - Entrada (50%)", issue_date=d(-5), due_date=d(-3), received_date=d(-3), amount=half0, received_amount=half0, method="Pix"),
        Receivable(client_id=c[1], job_id=jobs[0].id, quote_id=quotes[0].id, description=f"{quotes[0].number} - Saldo na conclusão (50%)", issue_date=d(-5), due_date=d(3), amount=half0, method="Boleto"),
        Receivable(client_id=c[0], job_id=jobs[1].id, quote_id=quotes[1].id, description=f"{quotes[1].number} - Entrada (50%)", issue_date=d(-1), due_date=d(2), amount=half1, received_amount=5000, received_date=d(-1), method="Transferência"),
        Receivable(client_id=c[0], job_id=jobs[1].id, quote_id=quotes[1].id, description=f"{quotes[1].number} - Saldo na conclusão (50%)", issue_date=d(-1), due_date=d(8), amount=half1, method="Boleto"),
        Receivable(client_id=c[3], job_id=jobs[3].id, description="Reparo de calçada - parcela única", issue_date=d(-12), due_date=d(-10), received_date=d(-10), amount=3800, received_amount=3800, method="Pix"),
        Receivable(client_id=c[4], description="Manutenção emergencial (serviço anterior)", issue_date=d(-40), due_date=d(-20), amount=1200, method="Boleto"),
        Receivable(client_id=c[2], description="Laudo elétrico", issue_date=d(-70), due_date=d(-55), received_date=d(-55), amount=2600, received_amount=2600, method="Pix"),
        Receivable(client_id=c[0], description="Projeto elétrico loja", issue_date=d(-100), due_date=d(-90), received_date=d(-88), amount=7400, received_amount=7400, method="Transferência"),
    ]
    await db.receivables.insert_many([r.model_dump() for r in recs])
    await db.settings.update_one({"id": "main"}, {"$set": Settings(tithe_enabled=True).model_dump()}, upsert=True)
    print("Seed concluído.")


if __name__ == "__main__":
    asyncio.run(main())
