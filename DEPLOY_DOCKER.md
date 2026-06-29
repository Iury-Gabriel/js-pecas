# Deploy na VPS com Docker

Este projeto agora sobe com 3 containers:
- `frontend` (Next.js)
- `backend` (Node + Prisma)
- `postgres` (PostgreSQL)

Persistencia de arquivos no backend:
- `uploads/avatars` fica em volume Docker
- `uploads/task-inputs` fica em volume Docker

## 1) Preparar variaveis

```bash
cp .env.docker.example .env
```

Edite o `.env` e ajuste pelo menos:
- `POSTGRES_PASSWORD`
- `NEXT_PUBLIC_BACKEND_URL` (opcional, recomendado em producao: `http://SEU_IP:4000` ou seu dominio)
- `EXTERNAL_API_SECRET` (segredo para assinar a chave API externa)

## 2) Subir tudo

```bash
docker compose --env-file .env up -d --build
```

## 3) Ver logs

```bash
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f postgres
```

## 4) Como funciona o bootstrap do banco

Ao iniciar o `backend`, ele executa automaticamente:
1. `prisma generate`
2. `prisma migrate deploy` (com retry)
3. se falhar, faz fallback para `prisma db push` (tambem com retry)
4. inicia a API

Opcional:
- `PRISMA_RUN_SEED=true` para rodar seed na inicializacao.
- Atencao: o seed atual limpa e recria dados.
- `EXTERNAL_API_TOKEN_DAYS=365` para definir validade padrao da chave API.

## 5) Atualizar versao no servidor

```bash
git pull
docker compose --env-file .env up -d --build
```

Observacao:
- Se uma imagem de task ja foi perdida antes dessa configuracao, o volume novo nao recupera o arquivo antigo.
- A partir desta configuracao, novas imagens de task passam a sobreviver ao redeploy do container backend.

## 6) Comandos uteis

Executar seed manualmente:
```bash
docker compose exec backend npm run prisma:seed
```

Executar migration manualmente:
```bash
docker compose exec backend npm run prisma:migrate:deploy
```

Parar tudo:
```bash
docker compose down
```

Parar e remover volume do banco (apaga dados):
```bash
docker compose down -v
```
