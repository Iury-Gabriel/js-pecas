const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { makeId } = require("../../../shared/utils/ids")
const { requireRequester } = require("../middlewares/requester")
const aiService = require("../../../application/services/ai.service")
const whatsapp = require("../../../infrastructure/external/whatsapp/whatsapp.service")

const router = express.Router()

const MAX_ATTEMPTS = 3
const ABANDON_HOURS = 24

const itemDTO = z.object({
  productId: z.string().optional().nullable(),
  descricao: z.string().min(1),
  quantidade: z.number().int().min(1).optional().default(1),
  precoUnit: z.number().min(0).optional().default(0),
})

const quoteDTO = z.object({
  clientId: z.string().min(1),
  conversationId: z.string().optional().nullable(),
  lojaId: z.string().optional().nullable(),
  vendedorId: z.string().optional().nullable(),
  origem: z.string().optional(),
  items: z.array(itemDTO).min(1),
})

function discountForAttempt(motivo, attempt) {
  if (motivo !== "preco") return null
  if (attempt <= 1) return 5
  return 10
}

async function inferMotivo(quote) {
  if (quote.motivoAbandono) return quote.motivoAbandono
  // Heurística simples de motivo provável
  const items = await prisma.quoteItem.findMany({
    where: { quoteId: quote.id },
    include: { product: true },
  })
  const semEstoque = items.some((i) => i.product && i.product.estoque <= 0)
  if (semEstoque) return "estoque"
  if (quote.total >= 3000) return "preco"
  return "sem_resposta"
}

async function runRecovery(quoteId) {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: { client: true, recoveryAttempts: true },
  })
  if (!quote) return { ok: false, reason: "not_found" }
  const attemptCount = quote.recoveryAttempts.length
  if (attemptCount >= MAX_ATTEMPTS) return { ok: false, reason: "max_attempts" }

  const motivo = await inferMotivo(quote)
  const attempt = attemptCount + 1
  const discountPct = discountForAttempt(motivo, attempt)

  const message = await aiService.generateRecoveryMessage({
    client: quote.client,
    motivo,
    attempt,
    discountPct,
  })

  const sent = quote.client?.phone
    ? await whatsapp.sendMessage({ to: quote.client.phone, text: message })
    : { ok: true, provider: "simulator", simulated: true }

  const record = await prisma.recoveryAttempt.create({
    data: {
      id: makeId("rec"),
      quoteId: quote.id,
      attempt,
      motivo,
      channel: "whatsapp",
      message,
      discountPct: discountPct || undefined,
    },
  })
  await prisma.quote.update({
    where: { id: quote.id },
    data: { motivoAbandono: motivo, lastActivityAt: new Date() },
  })
  return { ok: true, attempt: record, sent }
}

// Lista de orçamentos
router.get(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const { status } = req.query
    const quotes = await prisma.quote.findMany({
      where: status ? { status: String(status) } : {},
      orderBy: { lastActivityAt: "desc" },
      include: {
        client: { select: { id: true, name: true, phone: true } },
        vendedor: { select: { id: true, name: true } },
        _count: { select: { items: true, recoveryAttempts: true } },
      },
    })
    res.json(quotes)
  })
)

router.get(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
      include: {
        client: true,
        items: { include: { product: true } },
        recoveryAttempts: { orderBy: { sentAt: "asc" } },
      },
    })
    if (!quote) return res.status(404).json({ message: "Orçamento não encontrado." })
    res.json(quote)
  })
)

router.post(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = quoteDTO.parse(req.body)
    const total = data.items.reduce((sum, i) => sum + i.quantidade * i.precoUnit, 0)
    const numero = (await prisma.quote.count()) + 1001

    const quote = await prisma.quote.create({
      data: {
        id: makeId("orc"),
        numero,
        clientId: data.clientId,
        conversationId: data.conversationId || null,
        lojaId: data.lojaId || null,
        vendedorId: data.vendedorId || null,
        origem: data.origem || "whatsapp",
        status: "aberto",
        total,
        items: {
          create: data.items.map((i) => ({
            id: makeId("item"),
            productId: i.productId || null,
            descricao: i.descricao,
            quantidade: i.quantidade,
            precoUnit: i.precoUnit,
            subtotal: i.quantidade * i.precoUnit,
          })),
        },
      },
      include: { items: true },
    })
    res.status(201).json(quote)
  })
)

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = z
      .object({
        status: z.enum(["aberto", "fechado", "abandonado", "recuperado", "perdido"]).optional(),
        motivoAbandono: z.enum(["preco", "duvida_tecnica", "estoque", "sem_resposta"]).optional().nullable(),
      })
      .parse(req.body)

    const patch = { ...data, lastActivityAt: new Date() }
    if (data.status === "fechado") patch.closedAt = new Date()
    if (data.status === "abandonado") patch.abandonedAt = new Date()
    if (data.status === "recuperado") patch.recoveredAt = new Date()

    const quote = await prisma.quote.update({ where: { id: req.params.id }, data: patch })

    // Ao fechar/recuperar, atualiza estatísticas de compra do cliente
    if (data.status === "fechado" || data.status === "recuperado") {
      const client = await prisma.client.findUnique({ where: { id: quote.clientId } })
      if (client) {
        const comprasCount = client.comprasCount + 1
        const totalCompras = client.totalCompras + quote.total
        await prisma.client.update({
          where: { id: client.id },
          data: {
            comprasCount,
            totalCompras,
            ticketMedio: totalCompras / comprasCount,
            lastPurchaseAt: new Date(),
            leadType: "recorrente",
            leadStatus: "ativo",
          },
        })
      }
    }
    res.json(quote)
  })
)

// Recuperação manual de um orçamento
router.post(
  "/:id/recover",
  requireRequester,
  asyncHandler(async (req, res) => {
    const result = await runRecovery(req.params.id)
    if (!result.ok) return res.status(400).json({ message: result.reason })
    res.status(201).json(result)
  })
)

// Detecta abandonados e dispara recuperação em lote
router.post(
  "/recuperacao/run",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const cutoff = new Date(Date.now() - ABANDON_HOURS * 60 * 60 * 1000)

    // 1) Marca abertos sem atividade há +24h como abandonados
    const stale = await prisma.quote.findMany({
      where: { status: "aberto", lastActivityAt: { lt: cutoff } },
    })
    for (const q of stale) {
      const motivo = await inferMotivo(q)
      await prisma.quote.update({
        where: { id: q.id },
        data: { status: "abandonado", abandonedAt: new Date(), motivoAbandono: motivo },
      })
    }

    // 2) Dispara recuperação para abandonados com tentativas < máx
    const abandoned = await prisma.quote.findMany({
      where: { status: "abandonado" },
      include: { _count: { select: { recoveryAttempts: true } } },
    })
    const results = []
    for (const q of abandoned) {
      if (q._count.recoveryAttempts >= MAX_ATTEMPTS) continue
      const r = await runRecovery(q.id)
      results.push({ quoteId: q.id, ...r })
    }
    res.json({ detectedAbandoned: stale.length, recoveries: results.filter((r) => r.ok).length })
  })
)

// Painel de recuperação
router.get(
  "/recuperacao/painel",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const [abandonados, recuperados, attempts] = await Promise.all([
      prisma.quote.findMany({ where: { status: { in: ["abandonado", "recuperado"] } } }),
      prisma.quote.findMany({ where: { status: "recuperado" } }),
      prisma.recoveryAttempt.groupBy({ by: ["motivo"], _count: { _all: true } }),
    ])

    const totalAbandonado = abandonados.reduce((s, q) => s + q.total, 0)
    const receitaRecuperada = recuperados.reduce((s, q) => s + q.total, 0)
    const taxaRecuperacao =
      abandonados.length > 0 ? Math.round((recuperados.length / abandonados.length) * 100) : 0

    res.json({
      totalAbandonados: abandonados.length,
      totalRecuperados: recuperados.length,
      taxaRecuperacao,
      totalValorAbandonado: totalAbandonado,
      receitaRecuperada,
      porMotivo: attempts.map((a) => ({ motivo: a.motivo || "sem_resposta", total: a._count._all })),
    })
  })
)

module.exports = { router, runRecovery, inferMotivo }
