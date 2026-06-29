const express = require("express")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { requireRequester } = require("../middlewares/requester")

const router = express.Router()

router.get(
  "/stats",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const riskCutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000)

    const [
      totalClientes,
      leadsAtivos,
      inativos,
      mql,
      scoreAgg,
      quotesByStatus,
      conversasAbertas,
      conversasEscaladas,
      crossEnviados,
      crossAceitos,
      clientesEmRisco,
      urgenciaGroups,
      vendedorGroups,
    ] = await Promise.all([
      prisma.client.count(),
      prisma.client.count({ where: { leadStatus: { in: ["lead", "ativo"] } } }),
      prisma.client.count({ where: { leadStatus: "inativo" } }),
      prisma.client.count({ where: { score: { gte: 70 } } }),
      prisma.client.aggregate({ _avg: { score: true } }),
      prisma.quote.groupBy({ by: ["status"], _count: { _all: true }, _sum: { total: true } }),
      prisma.conversation.count({ where: { status: { in: ["aberta", "aguardando_cliente"] } } }),
      prisma.conversation.count({ where: { status: "escalada" } }),
      prisma.crossSellOffer.count({ where: { status: { in: ["enviado", "aceito"] } } }),
      prisma.crossSellOffer.count({ where: { status: "aceito" } }),
      prisma.client.count({
        where: { leadType: "recorrente", lastPurchaseAt: { not: null, lt: riskCutoff } },
      }),
      prisma.client.groupBy({ by: ["urgencia"], _count: { _all: true } }),
      prisma.quote.groupBy({
        by: ["vendedorId"],
        where: { status: { in: ["fechado", "recuperado"] } },
        _count: { _all: true },
        _sum: { total: true },
      }),
    ])

    const statusMap = {}
    for (const row of quotesByStatus) {
      statusMap[row.status] = { count: row._count._all, total: row._sum.total || 0 }
    }
    const orcAbertos = statusMap.aberto?.count || 0
    const orcFechados = statusMap.fechado?.count || 0
    const orcAbandonados = statusMap.abandonado?.count || 0
    const orcRecuperados = statusMap.recuperado?.count || 0
    const orcPerdidos = statusMap.perdido?.count || 0
    const resolvidos = orcFechados + orcRecuperados + orcAbandonados + orcPerdidos
    const taxaConversao = resolvidos > 0 ? Math.round(((orcFechados + orcRecuperados) / resolvidos) * 100) : 0

    const receitaFechada = (statusMap.fechado?.total || 0) + (statusMap.recuperado?.total || 0)
    const receitaRecuperada = statusMap.recuperado?.total || 0

    // Top vendedores (nomes)
    const vendedorIds = vendedorGroups.map((v) => v.vendedorId).filter(Boolean)
    const vendedores = vendedorIds.length
      ? await prisma.user.findMany({
          where: { id: { in: vendedorIds } },
          select: { id: true, name: true },
        })
      : []
    const nameById = Object.fromEntries(vendedores.map((u) => [u.id, u.name]))
    const topVendedores = vendedorGroups
      .filter((v) => v.vendedorId)
      .map((v) => ({
        id: v.vendedorId,
        name: nameById[v.vendedorId] || "—",
        vendas: v._count._all,
        receita: v._sum.total || 0,
      }))
      .sort((a, b) => b.receita - a.receita)
      .slice(0, 5)

    const urg = { alta: 0, media: 0, baixa: 0 }
    for (const g of urgenciaGroups) urg[g.urgencia] = g._count._all

    res.json({
      totalClientes,
      leadsAtivos,
      inativos,
      mql,
      scoreMedio: Math.round(scoreAgg._avg.score || 0),
      orcamentosAbertos: orcAbertos,
      orcamentosFechados: orcFechados,
      orcamentosAbandonados: orcAbandonados,
      orcamentosRecuperados: orcRecuperados,
      taxaConversao,
      receitaFechada,
      receitaRecuperada,
      conversasAbertas,
      conversasEscaladas,
      crossSellEnviados: crossEnviados,
      crossSellAceitos: crossAceitos,
      clientesEmRisco,
      porUrgencia: urg,
      funil: [
        { etapa: "Leads", valor: leadsAtivos },
        { etapa: "Qualificados (MQL)", valor: mql },
        { etapa: "Orçamentos", valor: orcAbertos + orcFechados + orcAbandonados + orcRecuperados },
        { etapa: "Fechados", valor: orcFechados + orcRecuperados },
      ],
      topVendedores,
    })
  })
)

module.exports = router
