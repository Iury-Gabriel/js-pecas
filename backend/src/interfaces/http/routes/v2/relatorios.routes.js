const express = require("express")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

// ----------------------------------------------------------------------------
// Helpers de mapeamento (row -> shape da API, igual aos tipos em lib/mock/data)
// ----------------------------------------------------------------------------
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

function npsScore(rows) {
  if (!rows.length) return 0
  const prom = rows.filter((r) => r.score >= 9).length
  const detr = rows.filter((r) => r.score <= 6).length
  return Math.round(((prom - detr) / rows.length) * 100)
}

// ----------------------------------------------------------------------------
// Builders por tipo de relatório
// ----------------------------------------------------------------------------
async function buildComercial() {
  const stores = await prisma.store.findMany()
  const faturamentoMes = stores.reduce((s, st) => s + st.revenueMonth, 0)
  const npsRows = await prisma.npsResponse.findMany({ select: { score: true } })
  const npsGeral = npsScore(npsRows)
  const leadsQuentes = await prisma.client.count({ where: { tier: "quente" } })

  return {
    title: "Performance comercial geral",
    faturamentoMes,
    taxaConversao: await meta("dashboard.taxaConversao", 0),
    leadsQuentes,
    npsGeral,
    faturamentoDiario: await meta("dashboard.faturamentoDiario", []),
    novosVsReativados: await meta("dashboard.novosVsReativados", []),
    vendasPorCanal: await meta("dashboard.vendasPorCanal", []),
    stores: stores.map(mapStore).sort((a, b) => b.revenueMonth - a.revenueMonth),
  }
}

async function buildLojas() {
  const stores = await prisma.store.findMany()
  const list = stores.map(mapStore).sort((a, b) => b.revenueMonth - a.revenueMonth)
  return {
    title: "Performance por loja",
    totalRevenue: list.reduce((s, x) => s + x.revenueMonth, 0),
    acimaMeta: list.filter((s) => s.performance === "acima").length,
    npsMedio: list.length ? Math.round(list.reduce((s, x) => s + x.nps, 0) / list.length) : 0,
    count: list.length,
    stores: list,
  }
}

async function buildVendedores() {
  const sellers = await prisma.seller.findMany()
  const list = sellers.map(mapSeller).sort((a, b) => b.salesRevenueMonth - a.salesRevenueMonth)
  const count = list.length
  return {
    title: "Performance por vendedor",
    count,
    totalSales: list.reduce((s, x) => s + x.salesClosedMonth, 0),
    avgConversion: count ? list.reduce((s, x) => s + x.conversionRate, 0) / count : 0,
    avgScore: count ? Math.round(list.reduce((s, x) => s + x.avgScore, 0) / count) : 0,
    sellers: list,
  }
}

async function buildClientes() {
  const statuses = ["ativo", "inativo", "reengajando", "novo"]
  const tiers = ["quente", "morno", "frio"]
  const byStatus = {}
  const byTier = {}
  await Promise.all([
    ...statuses.map(async (st) => {
      byStatus[st] = await prisma.client.count({ where: { status: st } })
    }),
    ...tiers.map(async (t) => {
      byTier[t] = await prisma.client.count({ where: { tier: t } })
    }),
  ])
  const total = await prisma.client.count()
  const topClients = await prisma.client.findMany({
    orderBy: { totalPurchased: "desc" },
    take: 12,
    select: {
      id: true, name: true, company: true, status: true, tier: true, totalPurchased: true, score: true,
    },
  })
  return {
    title: "Base de clientes",
    total,
    byStatus,
    byTier,
    novosVsReativados: await meta("dashboard.novosVsReativados", []),
    topClients,
  }
}

async function buildOrcamentos() {
  const quotes = await prisma.quote.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true, clientName: true, sellerName: true, total: true,
      reason: true, reasonLabel: true, status: true, createdAt: true,
    },
  })
  const total = quotes.reduce((s, q) => s + q.total, 0)
  const byStatus = {}
  const byReason = {}
  for (const q of quotes) {
    byStatus[q.status] = (byStatus[q.status] || 0) + 1
    if (!byReason[q.reason]) byReason[q.reason] = { reason: q.reason, label: q.reasonLabel, count: 0, total: 0 }
    byReason[q.reason].count += 1
    byReason[q.reason].total += q.total
  }
  return {
    title: "Orçamentos",
    count: quotes.length,
    total,
    recuperados: byStatus.recuperado || 0,
    abandonados: byStatus.abandonado || 0,
    byStatus,
    byReason: Object.values(byReason).sort((a, b) => b.count - a.count),
    quotes: quotes.slice(0, 12),
  }
}

async function buildCrossSell() {
  const ops = await prisma.crossSellOp.findMany()
  const byCategory = {}
  for (const o of ops) {
    byCategory[o.category] = (byCategory[o.category] || 0) + o.estimatedValue
  }
  const convertidas = ops.filter((o) => o.status === "convertida").length
  return {
    title: "Cross-sell",
    count: ops.length,
    convertidas,
    potencial: ops.reduce((s, o) => s + o.estimatedValue, 0),
    conversao: ops.length ? (convertidas / ops.length) * 100 : 0,
    byCategory: Object.entries(byCategory)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total),
    ops: ops.map((o) => ({
      id: o.id, clientName: o.clientName, recommendedProduct: o.recommendedProduct,
      category: o.category, estimatedValue: o.estimatedValue, status: o.status,
    })).slice(0, 15),
  }
}

async function buildCampanhas() {
  const rows = await prisma.campaign.findMany()
  const campaigns = rows.map((c) => ({
    id: c.id, name: c.name, status: c.status,
    metrics: {
      sent: c.metricSent, opened: c.metricOpened, responded: c.metricResponded,
      converted: c.metricConverted, revenue: c.metricRevenue,
    },
  }))
  return {
    title: "Campanhas",
    count: campaigns.length,
    sent: campaigns.reduce((s, c) => s + c.metrics.sent, 0),
    converted: campaigns.reduce((s, c) => s + c.metrics.converted, 0),
    revenue: campaigns.reduce((s, c) => s + c.metrics.revenue, 0),
    campaigns: [...campaigns].sort((a, b) => b.metrics.revenue - a.metrics.revenue),
  }
}

const MES_NUM_TO_ABBR = {
  "01": "jan", "02": "fev", "03": "mar", "04": "abr", "05": "mai", "06": "jun",
  "07": "jul", "08": "ago", "09": "set", 10: "out", 11: "nov", 12: "dez",
}
const MESES_12 = ["jul", "ago", "set", "out", "nov", "dez", "jan", "fev", "mar", "abr", "mai", "jun"]

async function buildNps() {
  const [rows, stores] = await Promise.all([
    prisma.npsResponse.findMany(),
    prisma.store.findMany({ select: { name: true, uf: true } }),
  ])
  const total = rows.length
  const promoters = rows.filter((r) => r.score >= 9).length
  const detractors = rows.filter((r) => r.score <= 6).length
  const neutrals = total - promoters - detractors
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0)

  const byMonthAbbr = new Map()
  for (const r of rows) {
    const mm = typeof r.date === "string" ? r.date.slice(5, 7) : ""
    const abbr = MES_NUM_TO_ABBR[mm]
    if (!abbr) continue
    if (!byMonthAbbr.has(abbr)) byMonthAbbr.set(abbr, [])
    byMonthAbbr.get(abbr).push(r)
  }
  const monthlyEvolution = MESES_12.filter((m) => byMonthAbbr.has(m)).map((m) => ({
    month: m, nps: npsScore(byMonthAbbr.get(m)),
  }))
  let variationVsPrev = 0
  if (monthlyEvolution.length >= 2) {
    variationVsPrev =
      monthlyEvolution[monthlyEvolution.length - 1].nps - monthlyEvolution[monthlyEvolution.length - 2].nps
  }

  const ufByStore = new Map(stores.map((s) => [s.name, s.uf]))
  const byStoreMap = new Map()
  for (const r of rows) {
    if (!byStoreMap.has(r.storeName)) byStoreMap.set(r.storeName, [])
    byStoreMap.get(r.storeName).push(r)
  }
  const byStore = Array.from(byStoreMap.entries())
    .map(([storeName, list]) => ({ storeName, uf: ufByStore.get(storeName) || "", nps: npsScore(list) }))
    .sort((a, b) => b.nps - a.nps)

  return {
    title: "NPS",
    overall: npsScore(rows),
    promoters,
    neutrals,
    detractors,
    promotersPct: pct(promoters),
    detractorsPct: pct(detractors),
    totalResponses: total,
    variationVsPrev,
    monthlyEvolution,
    byStore,
  }
}

async function buildEstoque() {
  const statuses = ["ok", "baixo", "zerado", "encalhado"]
  const byStatus = {}
  await Promise.all(
    statuses.map(async (st) => {
      byStatus[st] = await prisma.part.count({ where: { status: st } })
    }),
  )
  const total = await prisma.part.count()
  const rows = await prisma.part.findMany({
    where: { status: { in: ["zerado", "baixo", "encalhado"] } },
    take: 15,
    select: {
      id: true, description: true, category: true, totalStock: true, min: true, status: true,
    },
  })
  return {
    title: "Estoque",
    total,
    byStatus,
    ruptura: byStatus.zerado || 0,
    baixo: byStatus.baixo || 0,
    encalhado: byStatus.encalhado || 0,
    parts: rows.map((p) => ({
      code: p.id, description: p.description, category: p.category,
      totalStock: p.totalStock, min: p.min, status: p.status,
    })),
  }
}

async function buildIndicacoes() {
  const rows = await prisma.referral.findMany({ orderBy: { date: "desc" } })
  const byStatus = {}
  for (const r of rows) byStatus[r.status] = (byStatus[r.status] || 0) + 1
  const fechou = rows.filter((r) => r.status === "fechou")
  const total = rows.length
  return {
    title: "Indicações",
    total,
    conversionRate: total ? (fechou.length / total) * 100 : 0,
    revenue: fechou.reduce((s, r) => s + r.saleValue, 0),
    byStatus,
    referrals: rows.slice(0, 12).map((r) => ({
      id: r.id, referrer: r.referrer, referred: r.referred, storeName: r.storeName,
      saleValue: r.saleValue, status: r.status, date: r.date,
    })),
  }
}

const BUILDERS = {
  comercial: buildComercial,
  lojas: buildLojas,
  vendedores: buildVendedores,
  clientes: buildClientes,
  orcamentos: buildOrcamentos,
  crosssell: buildCrossSell,
  campanhas: buildCampanhas,
  nps: buildNps,
  estoque: buildEstoque,
  indicacoes: buildIndicacoes,
}

router.get(
  "/:type",
  requireRequester,
  asyncHandler(async (req, res) => {
    const builder = BUILDERS[req.params.type]
    if (builder) {
      const payload = await builder()
      return res.json(payload)
    }
    // Tipo não implementado -> payload genérico
    res.json({ title: req.params.type, kpis: [], rows: [] })
  })
)

module.exports = router
