const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

function mapClient(c) {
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
    scoreBreakdown: {
      comportamento: c.sbComportamento,
      historico: c.sbHistorico,
      frota: c.sbFrota,
      tempoResposta: c.sbTempoResposta,
    },
    vehicles: (c.vehicles || []).map((v) => ({
      plate: v.plate,
      model: v.model,
      year: v.year,
      type: v.type,
      km: v.km,
      nextMaintenance: v.nextMaintenance,
    })),
    purchases: (c.purchases || []).map((p) => ({
      id: p.id,
      date: p.date,
      items: JSON.parse(p.itemsJson || "[]"),
      value: p.value,
      storeName: p.storeName,
      sellerName: p.sellerName,
    })),
    openQuotesCount: c.openQuotesCount,
    npsHistory: (c.npsEntries || []).map((n) => ({
      date: n.date,
      score: n.score,
      comment: n.comment,
    })),
    timeline: (c.timeline || [])
      .map((t) => ({ date: t.date, type: t.type, label: t.label }))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
  }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const clients = await prisma.client.findMany({
      orderBy: { score: "desc" },
      include: { vehicles: true, purchases: true, npsEntries: true, timeline: true },
    })
    res.json(clients.map(mapClient))
  })
)

const patchSchema = z.object({
  lastContactHours: z.number().int().min(0),
})

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Dados inválidos." })
    }

    const existing = await prisma.client.findUnique({ where: { id: req.params.id } })
    if (!existing) {
      return res.status(404).json({ message: "Lead não encontrado." })
    }

    const updated = await prisma.client.update({
      where: { id: req.params.id },
      data: { lastContactHours: parsed.data.lastContactHours },
      include: { vehicles: true, purchases: true, npsEntries: true, timeline: true },
    })

    res.json(mapClient(updated))
  })
)

module.exports = router
