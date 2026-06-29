const express = require("express")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

function mapSeller(s) {
  return {
    id: s.id,
    name: s.name,
    initials: s.initials,
    storeId: s.storeId,
    storeName: s.storeName,
    uf: s.uf,
    avgScore: s.avgScore,
    activeLeads: s.activeLeads,
    openQuotes: s.openQuotes,
    salesClosedMonth: s.salesClosedMonth,
    salesRevenueMonth: s.salesRevenueMonth,
    goalMonth: s.goalMonth,
    attainmentPct: s.attainmentPct,
    conversionRate: s.conversionRate,
    avgResponseMin: s.avgResponseMin,
    clientNps: s.clientNps,
    ticketMedio: s.ticketMedio,
    leadsReceived: s.leadsReceived,
    leadsAttended: s.leadsAttended,
    hotLeadNoResponse: s.hotLeadNoResponse,
    history12: JSON.parse(s.history12Json || "[]"),
  }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const sellers = await prisma.seller.findMany({ orderBy: { salesRevenueMonth: "desc" } })
    res.json(sellers.map(mapSeller))
  })
)

router.get(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const seller = await prisma.seller.findUnique({ where: { id: req.params.id } })
    if (!seller) return res.status(404).json({ message: "Vendedor não encontrado." })

    const clients = await prisma.client.findMany({ where: { sellerId: seller.id } })
    res.json({
      ...mapSeller(seller),
      clients: clients.map((c) => ({
        id: c.id,
        name: c.name,
        company: c.company,
        status: c.status,
        tier: c.tier,
        score: c.score,
        totalPurchased: c.totalPurchased,
      })),
    })
  })
)

router.post(
  "/:id/notificar",
  requireRequester,
  asyncHandler(async (req, res) => {
    const seller = await prisma.seller.findUnique({ where: { id: req.params.id } })
    if (!seller) return res.status(404).json({ message: "Vendedor não encontrado." })

    const notification = await prisma.notification.create({
      data: {
        id: "ntf-" + Date.now(),
        userId: req.requester.id,
        type: "seller",
        title: `Notificação enviada a ${seller.name}`,
        description: `${seller.name} (${seller.storeName} · ${seller.uf}) foi notificado pela gestão.`,
      },
    })

    res.json({ ok: true, notification: { id: notification.id, title: notification.title } })
  })
)

module.exports = router
