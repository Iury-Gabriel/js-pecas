const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

// ---- mapeadores row -> shape da API ----------------------------------------

function mapConversation(c) {
  return {
    id: c.id,
    clientId: c.clientId,
    clientName: c.clientName,
    company: c.company,
    initials: c.initials,
    lastMessage: c.lastMessage,
    waitingMinutes: c.waitingMinutes,
    channel: c.channel,
    status: c.status,
    score: c.score,
    sellerName: c.sellerName,
    messages: (c.messages || [])
      .slice()
      .sort((a, b) => a.ord - b.ord)
      .map((m) => ({ from: m.fromRole, text: m.text, time: m.time })),
  }
}

function mapClient(cli) {
  if (!cli) return null
  return {
    id: cli.id,
    name: cli.name,
    company: cli.company,
    cnpj: cli.cnpj,
    fleetType: cli.fleetType,
    fleetLabel: cli.fleetLabel,
    uf: cli.uf,
    city: cli.city,
    storeId: cli.storeId,
    storeName: cli.storeName,
    sellerId: cli.sellerId,
    sellerName: cli.sellerName,
    whatsapp: cli.whatsapp,
    email: cli.email,
    lastPurchase: cli.lastPurchase,
    daysSinceLastPurchase: cli.daysSinceLastPurchase,
    totalPurchased: cli.totalPurchased,
    score: cli.score,
    status: cli.status,
    tier: cli.tier,
    scoreReason: cli.scoreReason,
    lastContactHours: cli.lastContactHours,
    nurtureStage: cli.nurtureStage,
    scoreBreakdown: {
      comportamento: cli.sbComportamento,
      historico: cli.sbHistorico,
      frota: cli.sbFrota,
      tempoResposta: cli.sbTempoResposta,
    },
    vehicles: (cli.vehicles || []).map((v) => ({
      plate: v.plate,
      model: v.model,
      year: v.year,
      type: v.type,
      km: v.km,
      nextMaintenance: v.nextMaintenance,
    })),
    purchases: (cli.purchases || []).map((p) => ({
      id: p.id,
      date: p.date,
      items: JSON.parse(p.itemsJson || "[]"),
      value: p.value,
      storeName: p.storeName,
      sellerName: p.sellerName,
    })),
    openQuotesCount: cli.openQuotesCount,
    npsHistory: (cli.npsEntries || []).map((n) => ({
      date: n.date,
      score: n.score,
      comment: n.comment,
    })),
    timeline: (cli.timeline || [])
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .map((t) => ({ date: t.date, type: t.type, label: t.label })),
  }
}

function nowHHMM() {
  const d = new Date()
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return `${hh}:${mm}`
}

// ---- GET /api/atendimento/conversations ------------------------------------

router.get(
  "/conversations",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const rows = await prisma.conversation.findMany({
      include: { messages: { orderBy: { ord: "asc" } } },
      orderBy: { waitingMinutes: "desc" },
    })
    res.json(rows.map(mapConversation))
  })
)

// ---- GET /api/atendimento/conversations/:id  (com client completo) ---------

router.get(
  "/conversations/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const conv = await prisma.conversation.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { ord: "asc" } } },
    })
    if (!conv) return res.status(404).json({ message: "Conversa não encontrada." })

    const cli = await prisma.client.findUnique({
      where: { id: conv.clientId },
      include: { vehicles: true, purchases: true, npsEntries: true, timeline: true },
    })

    res.json({ ...mapConversation(conv), client: mapClient(cli) })
  })
)

// ---- PATCH /api/atendimento/conversations/:id  { status } ------------------

const patchSchema = z.object({
  status: z.enum(["aguardando_ia", "aguardando_humano", "resolvido"]),
})

router.patch(
  "/conversations/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Status inválido." })
    }
    const existing = await prisma.conversation.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ message: "Conversa não encontrada." })

    const data = { status: parsed.data.status }
    // ao resolver, zera o tempo de espera
    if (parsed.data.status === "resolvido") data.waitingMinutes = 0

    await prisma.conversation.update({ where: { id: req.params.id }, data })

    const conv = await prisma.conversation.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { ord: "asc" } } },
    })
    const cli = await prisma.client.findUnique({
      where: { id: conv.clientId },
      include: { vehicles: true, purchases: true, npsEntries: true, timeline: true },
    })
    res.json({ ...mapConversation(conv), client: mapClient(cli) })
  })
)

// ---- POST /api/atendimento/conversations/:id/messages  { from, text } ------

const messageSchema = z.object({
  from: z.enum(["cliente", "ia", "vendedor"]),
  text: z.string().min(1),
})

router.post(
  "/conversations/:id/messages",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = messageSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Mensagem inválida." })
    }
    const existing = await prisma.conversation.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ message: "Conversa não encontrada." })

    const last = await prisma.message.findFirst({
      where: { conversationId: req.params.id },
      orderBy: { ord: "desc" },
    })
    const ord = (last ? last.ord : 0) + 1
    const time = nowHHMM()

    await prisma.message.create({
      data: {
        id: `msg-${req.params.id}-${ord}-${Date.now()}`,
        conversationId: req.params.id,
        fromRole: parsed.data.from,
        text: parsed.data.text,
        time,
        ord,
      },
    })

    // ao enviar mensagem do vendedor/ia, a espera reinicia
    await prisma.conversation.update({
      where: { id: req.params.id },
      data: { lastMessage: parsed.data.text, waitingMinutes: 0 },
    })

    const conv = await prisma.conversation.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { ord: "asc" } } },
    })
    const cli = await prisma.client.findUnique({
      where: { id: conv.clientId },
      include: { vehicles: true, purchases: true, npsEntries: true, timeline: true },
    })
    res.json({ ...mapConversation(conv), client: mapClient(cli) })
  })
)

module.exports = router
