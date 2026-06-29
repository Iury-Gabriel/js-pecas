const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

const REASON_LABELS = {
  preco: "Preço",
  duvida_tecnica: "Dúvida técnica",
  sem_resposta: "Sem resposta",
  estoque: "Estoque",
}

function mapQuote(q) {
  return {
    id: q.id,
    clientId: q.clientId,
    clientName: q.clientName,
    company: q.company,
    items: (q.items || []).map((it) => ({ name: it.name, qty: it.qty, price: it.price })),
    total: q.total,
    createdAt: q.createdAt,
    abandonedHours: q.abandonedHours,
    reason: q.reason,
    reasonLabel: q.reasonLabel || REASON_LABELS[q.reason] || q.reason,
    status: q.status,
    sellerName: q.sellerName,
    storeName: q.storeName,
    contactAttempts: (q.contactAttempts || []).map((a) => ({
      date: a.date,
      channel: a.channel,
      note: a.note,
    })),
    recommendedAction: q.recommendedAction,
  }
}

const QUOTE_INCLUDE = {
  items: true,
  contactAttempts: { orderBy: { date: "desc" } },
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const quotes = await prisma.quote.findMany({ include: QUOTE_INCLUDE })
    res.json(quotes.map(mapQuote))
  })
)

router.get(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
      include: QUOTE_INCLUDE,
    })
    if (!quote) return res.status(404).json({ message: "Orçamento não encontrado" })
    res.json(mapQuote(quote))
  })
)

const patchSchema = z.object({
  status: z.enum(["aberto", "abandonado", "follow_up", "recuperado", "perdido"]),
})

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Status inválido" })
    }
    const exists = await prisma.quote.findUnique({ where: { id: req.params.id } })
    if (!exists) return res.status(404).json({ message: "Orçamento não encontrado" })

    await prisma.quote.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    })
    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
      include: QUOTE_INCLUDE,
    })
    res.json(mapQuote(quote))
  })
)

const descontoSchema = z.object({
  pct: z.coerce.number().min(0).max(100),
})

router.post(
  "/:id/desconto",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = descontoSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Percentual inválido" })
    }
    const exists = await prisma.quote.findUnique({ where: { id: req.params.id } })
    if (!exists) return res.status(404).json({ message: "Orçamento não encontrado" })

    const pct = parsed.data.pct
    const today = new Date().toISOString().slice(0, 10)

    await prisma.contactAttempt.create({
      data: {
        id: `ca-${req.params.id}-${Date.now()}`,
        quoteId: req.params.id,
        date: today,
        channel: "WhatsApp",
        note: `Enviado desconto ${pct}%`,
      },
    })
    await prisma.quote.update({
      where: { id: req.params.id },
      data: { status: "follow_up" },
    })

    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
      include: QUOTE_INCLUDE,
    })
    res.json(mapQuote(quote))
  })
)

const contactSchema = z.object({
  channel: z.string().min(1).optional(),
  note: z.string().min(1),
})

router.post(
  "/:id/contato",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = contactSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Dados de contato inválidos" })
    }
    const exists = await prisma.quote.findUnique({ where: { id: req.params.id } })
    if (!exists) return res.status(404).json({ message: "Orçamento não encontrado" })

    const today = new Date().toISOString().slice(0, 10)

    await prisma.contactAttempt.create({
      data: {
        id: `ca-${req.params.id}-${Date.now()}`,
        quoteId: req.params.id,
        date: today,
        channel: parsed.data.channel || "Interno",
        note: parsed.data.note,
      },
    })
    await prisma.quote.update({
      where: { id: req.params.id },
      data: { status: "follow_up" },
    })

    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
      include: QUOTE_INCLUDE,
    })
    res.json(mapQuote(quote))
  })
)

module.exports = router
