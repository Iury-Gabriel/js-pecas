const express = require("express")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

function mapClientBase(c) {
  return {
    id: c.id,
    name: c.name,
    company: c.company,
    cnpj: c.cnpj,
    fleetType: c.fleetType,
    fleetLabel: c.fleetLabel,
    uf: c.uf,
    city: c.city,
    storeId: c.storeId,
    storeName: c.storeName,
    sellerId: c.sellerId,
    sellerName: c.sellerName,
    whatsapp: c.whatsapp,
    email: c.email,
    lastPurchase: c.lastPurchase,
    daysSinceLastPurchase: c.daysSinceLastPurchase,
    totalPurchased: c.totalPurchased,
    score: c.score,
    status: c.status,
    tier: c.tier,
    scoreReason: c.scoreReason,
    lastContactHours: c.lastContactHours,
    nurtureStage: c.nurtureStage,
    openQuotesCount: c.openQuotesCount,
    scoreBreakdown: {
      comportamento: c.sbComportamento,
      historico: c.sbHistorico,
      frota: c.sbFrota,
      tempoResposta: c.sbTempoResposta,
    },
  }
}

function mapVehicle(v) {
  return {
    plate: v.plate,
    model: v.model,
    year: v.year,
    type: v.type,
    km: v.km,
    nextMaintenance: v.nextMaintenance,
  }
}

function mapPurchase(p) {
  return {
    id: p.id,
    date: p.date,
    items: JSON.parse(p.itemsJson || "[]"),
    value: p.value,
    storeName: p.storeName,
    sellerName: p.sellerName,
  }
}

function mapQuote(q) {
  return {
    id: q.id,
    clientId: q.clientId,
    clientName: q.clientName,
    company: q.company,
    items: (q.items || []).map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
    total: q.total,
    createdAt: q.createdAt,
    abandonedHours: q.abandonedHours,
    reason: q.reason,
    reasonLabel: q.reasonLabel,
    status: q.status,
    sellerName: q.sellerName,
    storeName: q.storeName,
    contactAttempts: (q.contactAttempts || []).map((a) => ({ date: a.date, channel: a.channel, note: a.note })),
    recommendedAction: q.recommendedAction,
  }
}

function mapCrossSell(o) {
  return {
    id: o.id,
    clientId: o.clientId,
    clientName: o.clientName,
    company: o.company,
    vehicle: o.vehicle,
    lastRelatedPurchase: o.lastRelatedPurchase,
    recommendedProduct: o.recommendedProduct,
    category: o.category,
    reason: o.reason,
    estimatedValue: o.estimatedValue,
    status: o.status,
    sellerName: o.sellerName,
    storeName: o.storeName,
  }
}

// GET /api/clientes -> Client[] (lista; a tela filtra em memoria)
router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const clients = await prisma.client.findMany({
      include: {
        vehicles: true,
        purchases: true,
        npsEntries: true,
        timeline: true,
      },
      orderBy: { totalPurchased: "desc" },
    })

    res.json(
      clients.map((c) => ({
        ...mapClientBase(c),
        vehicles: c.vehicles.map(mapVehicle),
        purchases: c.purchases.map(mapPurchase),
        npsHistory: c.npsEntries.map((n) => ({ date: n.date, score: n.score, comment: n.comment })),
        timeline: [...c.timeline]
          .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
          .map((t) => ({ date: t.date, type: t.type, label: t.label })),
      })),
    )
  }),
)

// GET /api/clientes/:id -> Client completo (+ crossSell, quotes)
router.get(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const { id } = req.params
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        vehicles: true,
        purchases: true,
        npsEntries: true,
        timeline: true,
      },
    })
    if (!client) return res.status(404).json({ message: "Cliente não encontrado." })

    const [crossSell, quotes] = await Promise.all([
      prisma.crossSellOp.findMany({ where: { clientId: id } }),
      prisma.quote.findMany({
        where: { clientId: id },
        include: { items: true, contactAttempts: true },
        orderBy: { createdAt: "desc" },
      }),
    ])

    res.json({
      ...mapClientBase(client),
      vehicles: client.vehicles.map(mapVehicle),
      purchases: [...client.purchases]
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .map(mapPurchase),
      npsHistory: [...client.npsEntries]
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .map((n) => ({ date: n.date, score: n.score, comment: n.comment })),
      timeline: [...client.timeline]
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .map((t) => ({ date: t.date, type: t.type, label: t.label })),
      crossSell: crossSell.map(mapCrossSell),
      quotes: quotes.map(mapQuote),
    })
  }),
)

module.exports = router
