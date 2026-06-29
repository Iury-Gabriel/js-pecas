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
async function meta(key, fallback) {
  const row = await prisma.meta.findUnique({ where: { key } })
  return row ? JSON.parse(row.valueJson) : fallback
}

router.get(
  "/stats",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const [stores, sellers, npsRows] = await Promise.all([
      prisma.store.findMany(),
      prisma.seller.findMany(),
      prisma.npsResponse.findMany({ select: { score: true } }),
    ])

    const faturamentoMes = stores.reduce((s, st) => s + st.revenueMonth, 0)
    const orcamentosAbertos = await prisma.quote.count({ where: { status: { in: ["aberto", "abandonado", "follow_up"] } } })
    const leadsQuentes = await prisma.client.count({ where: { tier: "quente" } })
    const clientesReengajando = await prisma.client.count({ where: { status: "reengajando" } })

    const promoters = npsRows.filter((r) => r.score >= 9).length
    const detractors = npsRows.filter((r) => r.score <= 6).length
    const npsGeral = npsRows.length ? Math.round(((promoters - detractors) / npsRows.length) * 100) : 0

    const orcamentosAbandonados = await prisma.quote.count({ where: { status: "abandonado" } })
    const leadsQuentesSemContato = await prisma.client.count({ where: { tier: "quente", lastContactHours: { gt: 4 } } })
    const inativosAltoValor = await prisma.client.count({ where: { status: "inativo", totalPurchased: { gt: 40000 } } })
    const lojasAbaixoMeta = stores.filter((s) => s.performance === "abaixo").length

    const topVendedores = [...sellers].sort((a, b) => b.salesRevenueMonth - a.salesRevenueMonth).slice(0, 5).map(mapSeller)
    const topLojas = [...stores].sort((a, b) => b.attainmentPct - a.attainmentPct).slice(0, 5).map(mapStore)

    res.json({
      faturamentoMes,
      orcamentosAbertos,
      leadsQuentes,
      clientesReengajando,
      taxaConversao: await meta("dashboard.taxaConversao", 0),
      npsGeral,
      faturamentoDiario: await meta("dashboard.faturamentoDiario", []),
      novosVsReativados: await meta("dashboard.novosVsReativados", []),
      vendasPorCanal: await meta("dashboard.vendasPorCanal", []),
      alertas: { orcamentosAbandonados, leadsQuentesSemContato, inativosAltoValor, lojasAbaixoMeta },
      topVendedores,
      topLojas,
      stores: stores.map(mapStore),
    })
  })
)

module.exports = router
