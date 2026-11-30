# GestorPRO — SPEC

App de gestão (pt-BR, R$, DD/MM/AAAA, 24h) para empresa de obras civis e serviços elétricos. Mobile-first (barra inferior + botão central "+" com Gasto Rápido / Foto da Obra), sidebar no desktop. Tema escuro industrial (âmbar #FF9F1C), fontes Outfit / Plus Jakarta Sans / JetBrains Mono.

## Acesso
- Login Emergent-managed Clerk (e-mail/senha + Google), UI em pt-BR. Todas as rotas `/api/*` (exceto `/api/clerk/*`) exigem `Authorization: Bearer <token Clerk>` (`require_user` em `routers/business.py`).
- Dados compartilhados pela empresa (todos os usuários logados veem tudo, sem papéis).
- Credenciais de teste: `memory/test_credentials.md`.

## Modelo de dados (Mongo, campo `id` uuid) — `backend/models/schemas.py` ↔ `frontend/src/lib/types.ts`
clients (rating 1–5) · quotes (number ORC-AAAA-NNN, items, discount, extra_fees, subtotal/total calculados no backend, status, job_id) · jobs (start/end "YYYY-MM-DDTHH:MM", duration_hours, team, status, budget, labor_cost) · photos (job_id, stage Antes/Durante/Depois/Material/Ocorrência, image = data URL comprimida no aparelho ou URL) · materials (sku, unit, stock, min_stock, unit_cost) · movements (Entrada/Ajuste/Alocado/Consumido/Devolução) · job_materials (required/reserved/consumed) · expenses (gastos adicionais, receipt data URL, job_id opcional) · payables (status Pendente/Pago; "Atrasado" calculado na leitura; material_id/material_qty → entrada de estoque ao pagar) · receivables (received_amount; status calculado: A Receber/Recebido Parcial/Recebido/Em Atraso) · settings (id "main": company_name, tithe_enabled, tithe_percent, tithe_basis bruto|liquido|selecionados, tithe_selected_ids) · tithe_allocations.

## Regras principais
- Estoque `stock` = disponível. Alocado: stock−, reserved+. Consumido: tira do reservado primeiro, resto do estoque. Devolução: reserved−, stock+. Falta = max(0, pendente − estoque); "Comprar falta" cria conta a pagar vinculada à obra e ao material.
- Converter orçamento (`POST /quotes/{id}/convert`): cria obra (budget = total), lista de materiais (itens com material_id) e parcelas a receber (entrada % na data de início + saldo na conclusão); marca Aprovado; 409 se já convertido.
- Custo da obra = materiais (reservado+consumido × custo) + mão de obra + gastos adicionais vinculados + contas a pagar vinculadas (exceto as que já deram entrada no estoque). Lucro = orçado − custo.
- Resumo `/api/summary` (Painel + Finanças): totais, caixa = recebido − pago − gastos, lucro estimado, dízimo (0 quando desativado; configurações preservadas), estoque baixo, fotos recentes, próximas obras, contas vencidas/a vencer em 7 dias, 6 meses receitas×despesas. "Hoje" = America/Sao_Paulo no servidor.
- Fila offline (`frontend/src/lib/offline.ts`): gasto rápido e fotos ficam no localStorage sem conexão e sincronizam ao voltar (pílula "Sincronizado / aguardando").
- Ditado por voz via Web Speech API (pt-BR) nos campos de descrição/legenda/escopo.
- Proposta imprimível `/orcamentos/:id/imprimir` (Imprimir/PDF, WhatsApp, Compartilhar).

## Rotas frontend
/ · /obras · /obras/:id (?tab=resumo|materiais|fotos|custos) · /orcamentos · /orcamentos/novo · /orcamentos/:id · /orcamentos/:id/imprimir · /estoque · /gastos · /pagar · /receber · /financas · /clientes · /menu · /sign-in · /sign-up

## Seed
`cd /app/backend && python seed.py` (só insere se a base estiver vazia): 5 clientes, 14 materiais, 5 orçamentos, 6 obras, fotos, gastos, contas e dízimo ativo (10%).
