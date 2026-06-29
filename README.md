# JS Peças — Vendas com IA no WhatsApp (MVP)

Motor de vendas inteligente para a **JS Distribuidora de Autopeças** (linha pesada).
Aplicação **autocontida** (Next.js + Express/Prisma), com autenticação, usuários,
papéis/permissões, notificações e painel de integrações próprios — focada no domínio
comercial da JS Peças. **Banco SQLite embutido**, roda sem servidor de banco.

## Módulos do MVP

1. **Atendimento e Qualificação via WhatsApp com IA** (`/atendimento`)
   IA classifica a intenção, pontua o lead (score + urgência), responde
   automaticamente e escala para humano quando a urgência é alta ou há reclamação.
   Inclui um **simulador** de mensagem recebida para demonstrar o fluxo ponta a ponta.
2. **Recuperação de Orçamentos Abandonados** (`/recuperacao`)
   Detecta orçamentos parados há +24h, classifica o motivo provável (preço, dúvida
   técnica, estoque, sem resposta), aplica desconto progressivo e dispara a régua
   (até 3 tentativas). Painel com taxa de recuperação e receita recuperada.
3. **Cross-sell Inteligente por Frota** (`/cross-sell`)
   Cruza a frota do cliente + intervalos de manutenção + produtos complementares
   (companion SKUs) e gera ofertas personalizadas pela IA.
4. **Dashboard Comercial** (`/`)
   Funil de vendas, MQL, score médio, conversão, receita, urgência e top vendedores.

## Arquitetura

- **Frontend:** Next.js 16 + React 19 + Tailwind 4 + shadcn/ui (porta 3000).
- **Backend:** Express + Prisma (**SQLite**, arquivo `backend/prisma/dev.db`) — porta 4000.
- **IA:** abstração de provider com adapters **Claude (Anthropic)** e **OpenAI** via
  HTTP puro, selecionável por `AI_PROVIDER`. Sem chave, opera em **modo simulado**
  (heurístico determinístico) — 100% demonstrável offline.
- **WhatsApp:** abstração com **simulador** embutido + adapters Z-API / Evolution
  (entram por env quando houver credenciais). Webhook em `POST /api/whatsapp/webhook`.

## Pré-requisitos

- Node.js 18+ (testado com 22)
- **Nada além disso** — o banco é SQLite, embutido (sem PostgreSQL/servidor)

## Como rodar

### 1) Backend (porta 4000)

```bash
cd backend
npm install
npx prisma db push      # cria o SQLite (backend/prisma/dev.db) a partir do schema
npm run prisma:seed     # popula dados demo (lojas, vendedores, clientes, peças, orçamentos...)
npm run dev
```

`backend/.env` já vem com `DATABASE_URL="file:./dev.db"` e `AI_PROVIDER=mock`.

### 2) Frontend (porta 3000)

Na raiz do projeto:

```bash
npm install
npm run dev
```

Acesse http://localhost:3000

### Login de demonstração

```
admin@jspecas.com  /  123456
```

(outros usuários: supervisor@jspecas.com, carlos@jspecas.com, aline@jspecas.com — senha 123456)

## Configuração da IA (opcional)

Por padrão `AI_PROVIDER=mock` (heurístico, sem custo). Para usar IA real:

1. No `backend/.env`, defina `AI_PROVIDER=anthropic` (ou `openai`).
2. Cadastre a chave em **Configurações** na interface, ou no `.env`
   (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY`).
3. Modelo padrão: `claude-opus-4-8` (ajustável em `ANTHROPIC_MODEL`). Para alto volume
   no WhatsApp, `claude-haiku-4-5` é mais econômico.

A chave também pode ser salva criptografada no banco (tela de Configurações), com
prioridade sobre o `.env`.

## WhatsApp real (opcional)

No `backend/.env`:

```
WHATSAPP_PROVIDER=zapi
ZAPI_INSTANCE_ID=...
ZAPI_TOKEN=...
ZAPI_CLIENT_TOKEN=...
```

ou Evolution API (`WHATSAPP_PROVIDER=evolution` + `EVOLUTION_BASE_URL`, `EVOLUTION_INSTANCE`, `EVOLUTION_API_KEY`).
Aponte o webhook do provider para `POST http://SEU_HOST:4000/api/whatsapp/webhook`.

## Jobs automáticos (opcional)

Para automatizar a recuperação de abandonados e a geração de cross-sell:

```
JOBS_ENABLED=true
JOBS_INTERVAL_MINUTES=30
```

(Também é possível disparar manualmente pelos botões nas telas de Recuperação e Cross-sell.)

## Como demonstrar

1. **Atendimento:** em `/atendimento`, use o card "Simular mensagem recebida".
   Ex.: "preciso de orçamento de pastilha de freio" → a IA classifica, pontua e
   responde. Mande "a peça veio com defeito, estou insatisfeito" → escala para humano.
2. **Recuperação:** em `/recuperacao`, clique "Rodar recuperação agora" (detecta o
   orçamento aberto antigo do seed e dispara a régua). Veja o painel atualizar.
3. **Cross-sell:** em `/cross-sell`, gere uma sugestão para um cliente elegível e envie.
4. **Dashboard:** em `/`, veja funil, conversão e top vendedores.

## Observações

- Projeto **autocontido**: nenhum código herdado de outro sistema. O schema contém
  apenas o domínio da JS Peças (lojas, clientes, frota, produtos, conversas, orçamentos,
  recuperação e cross-sell) além do núcleo (usuários/auth/notificações/integrações).
- A IA usa fallback heurístico em qualquer falha/sem chave — o sistema nunca trava.
