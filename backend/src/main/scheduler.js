/**
 * Agendador de jobs do JS Peças (opt-in por env JOBS_ENABLED=true).
 *  - Detecta orçamentos abandonados (>24h sem atividade) e dispara a régua de
 *    recuperação (até 3 tentativas).
 *  - Gera ofertas de cross-sell para clientes elegíveis (compraram, têm frota,
 *    e estão "frios" há +7 dias) que ainda não receberam oferta.
 *
 * Tudo isso também pode ser acionado manualmente pela UI; o scheduler apenas
 * automatiza. Mantido com setInterval simples para não exigir infra extra.
 */
const { prisma } = require("../infrastructure/database/prisma-client")
const { runRecovery, inferMotivo } = require("../interfaces/http/routes/orcamentos.routes")
const { buildSuggestions } = require("../interfaces/http/routes/crosssell.routes")
const aiService = require("../application/services/ai.service")
const { makeId } = require("../shared/utils/ids")

const ABANDON_HOURS = 24
const MAX_ATTEMPTS = 3

async function recoveryTick() {
  const cutoff = new Date(Date.now() - ABANDON_HOURS * 60 * 60 * 1000)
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

  const abandoned = await prisma.quote.findMany({
    where: { status: "abandonado" },
    include: { _count: { select: { recoveryAttempts: true } } },
  })
  for (const q of abandoned) {
    if (q._count.recoveryAttempts >= MAX_ATTEMPTS) continue
    await runRecovery(q.id).catch(() => null)
  }
}

async function crossSellTick() {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  const clients = await prisma.client.findMany({
    where: { lastPurchaseAt: { not: null, lt: cutoff } },
    take: 20,
    include: { vehicles: true, _count: { select: { crossSellOffers: true } } },
  })
  for (const client of clients) {
    if (client.vehicles.length === 0 || client._count.crossSellOffers > 0) continue
    const products = await buildSuggestions(client)
    if (products.length === 0) continue
    const vehicle = client.vehicles[0]
    const message = await aiService.generateCrossSellMessage({ client, vehicle, products })
    await prisma.crossSellOffer.create({
      data: {
        id: makeId("xsell"),
        clientId: client.id,
        vehicleId: vehicle.id,
        status: "sugerido",
        productsJson: JSON.stringify(products),
        message,
        motivo: products[0].motivo,
        scheduledFor: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    })
  }
}

async function tick() {
  try {
    await recoveryTick()
    await crossSellTick()
  } catch (err) {
    console.error("[scheduler] erro no tick:", err.message)
  }
}

function start() {
  if (String(process.env.JOBS_ENABLED || "").toLowerCase() !== "true") {
    console.log("[scheduler] desativado (defina JOBS_ENABLED=true para ativar).")
    return
  }
  const intervalMin = Number(process.env.JOBS_INTERVAL_MINUTES || 30)
  console.log(`[scheduler] ativo — rodando a cada ${intervalMin} min.`)
  setInterval(tick, intervalMin * 60 * 1000)
}

module.exports = { start, tick }
