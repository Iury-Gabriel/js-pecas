const express = require("express")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

function mapStore(s) {
  return {
    id: s.id, name: s.name, city: s.city, uf: s.uf, region: s.region, manager: s.manager,
    sellersCount: s.sellersCount, revenueMonth: s.revenueMonth, goalMonth: s.goalMonth,
    attainmentPct: s.attainmentPct, nps: s.nps, leadsReceived: s.leadsReceived, leadsAttended: s.leadsAttended,
    mapX: s.mapX, mapY: s.mapY, performance: s.performance, history12: JSON.parse(s.history12Json || "[]"),
  }
}

function mapSeller(s) {
  return {
    id: s.id, name: s.name, initials: s.initials, storeId: s.storeId, storeName: s.storeName, uf: s.uf,
    avgScore: s.avgScore, activeLeads: s.activeLeads, openQuotes: s.openQuotes, salesClosedMonth: s.salesClosedMonth,
    salesRevenueMonth: s.salesRevenueMonth, goalMonth: s.goalMonth, attainmentPct: s.attainmentPct,
    conversionRate: s.conversionRate, avgResponseMin: s.avgResponseMin, clientNps: s.clientNps,
    ticketMedio: s.ticketMedio, leadsReceived: s.leadsReceived, leadsAttended: s.leadsAttended,
    hotLeadNoResponse: s.hotLeadNoResponse, history12: JSON.parse(s.history12Json || "[]"),
  }
}

// GET /api/lojas -> Store[]
router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const stores = await prisma.store.findMany()
    res.json(stores.map(mapStore))
  })
)

// GET /api/lojas/:id -> { ...store, sellers: Seller[] }
router.get(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const store = await prisma.store.findUnique({ where: { id: req.params.id } })
    if (!store) {
      res.status(404).json({ message: "Loja não encontrada" })
      return
    }
    const sellers = await prisma.seller.findMany({ where: { storeId: store.id } })
    res.json({ ...mapStore(store), sellers: sellers.map(mapSeller) })
  })
)

module.exports = router
