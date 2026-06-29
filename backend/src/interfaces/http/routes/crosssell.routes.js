const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { makeId } = require("../../../shared/utils/ids")
const { requireRequester } = require("../middlewares/requester")
const aiService = require("../../../application/services/ai.service")
const whatsapp = require("../../../infrastructure/external/whatsapp/whatsapp.service")

const router = express.Router()

// Monta a lista de produtos complementares sugeridos para um cliente,
// cruzando: companion SKUs da última compra + itens de manutenção por intervalo.
async function buildSuggestions(client) {
  const suggestions = new Map()

  // 1) Companion SKUs dos itens do último orçamento fechado/recuperado
  const lastQuote = await prisma.quote.findFirst({
    where: { clientId: client.id, status: { in: ["fechado", "recuperado"] } },
    orderBy: { closedAt: "desc" },
    include: { items: { include: { product: true } } },
  })
  if (lastQuote) {
    for (const item of lastQuote.items) {
      const skus = item.product?.companionSkusJson
        ? JSON.parse(item.product.companionSkusJson)
        : []
      if (skus.length) {
        const companions = await prisma.product.findMany({ where: { sku: { in: skus } } })
        for (const p of companions) {
          suggestions.set(p.sku, {
            sku: p.sku,
            nome: p.name,
            preco: p.preco,
            motivo: "complemento_compra",
          })
        }
      }
    }
  }

  // 2) Itens de manutenção por intervalo (ex.: filtros), se a frota existe
  if (suggestions.size < 3) {
    const manutencao = await prisma.product.findMany({
      where: { intervaloKm: { not: null }, isActive: true },
      orderBy: { categoria: "asc" },
      take: 6,
    })
    for (const p of manutencao) {
      if (suggestions.size >= 4) break
      if (!suggestions.has(p.sku)) {
        suggestions.set(p.sku, {
          sku: p.sku,
          nome: p.name,
          preco: p.preco,
          motivo: "intervalo_manutencao",
        })
      }
    }
  }

  return Array.from(suggestions.values()).slice(0, 4)
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const { status } = req.query
    const offers = await prisma.crossSellOffer.findMany({
      where: status ? { status: String(status) } : {},
      orderBy: { createdAt: "desc" },
      include: {
        client: { select: { id: true, name: true, phone: true } },
        vehicle: { select: { id: true, marca: true, modelo: true, ano: true } },
      },
    })
    res.json(
      offers.map((o) => ({ ...o, products: o.productsJson ? JSON.parse(o.productsJson) : [] }))
    )
  })
)

// Clientes elegíveis para cross-sell (compraram, têm frota e estão "frios")
router.get(
  "/elegiveis",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const clients = await prisma.client.findMany({
      where: { lastPurchaseAt: { not: null, lt: cutoff } },
      orderBy: { lastPurchaseAt: "desc" },
      take: 50,
      include: {
        vehicles: { select: { id: true, marca: true, modelo: true, ano: true } },
        _count: { select: { crossSellOffers: true } },
      },
    })
    res.json(clients.filter((c) => c.vehicles.length > 0))
  })
)

// Gera uma oferta de cross-sell para um cliente
router.post(
  "/suggest",
  requireRequester,
  asyncHandler(async (req, res) => {
    const { clientId } = z.object({ clientId: z.string().min(1) }).parse(req.body)
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: { vehicles: true },
    })
    if (!client) return res.status(404).json({ message: "Cliente não encontrado." })

    const products = await buildSuggestions(client)
    if (products.length === 0) {
      return res.status(400).json({ message: "Sem sugestões de cross-sell para este cliente." })
    }

    const vehicle = client.vehicles[0] || null
    const message = await aiService.generateCrossSellMessage({ client, vehicle, products })

    const offer = await prisma.crossSellOffer.create({
      data: {
        id: makeId("xsell"),
        clientId: client.id,
        vehicleId: vehicle?.id || null,
        status: "sugerido",
        productsJson: JSON.stringify(products),
        message,
        motivo: products[0].motivo,
        scheduledFor: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    })
    res.status(201).json({ ...offer, products })
  })
)

// Envia a oferta via WhatsApp
router.post(
  "/:id/send",
  requireRequester,
  asyncHandler(async (req, res) => {
    const offer = await prisma.crossSellOffer.findUnique({
      where: { id: req.params.id },
      include: { client: true },
    })
    if (!offer) return res.status(404).json({ message: "Oferta não encontrada." })
    const sent = offer.client?.phone
      ? await whatsapp.sendMessage({ to: offer.client.phone, text: offer.message || "" })
      : { ok: true, simulated: true }
    const updated = await prisma.crossSellOffer.update({
      where: { id: offer.id },
      data: { status: "enviado", sentAt: new Date() },
    })
    res.json({ ...updated, sent })
  })
)

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = z
      .object({ status: z.enum(["sugerido", "enviado", "aceito", "recusado", "expirado"]) })
      .parse(req.body)
    const updated = await prisma.crossSellOffer.update({
      where: { id: req.params.id },
      data: { ...data, respondedAt: ["aceito", "recusado"].includes(data.status) ? new Date() : undefined },
    })
    res.json(updated)
  })
)

module.exports = { router, buildSuggestions }
