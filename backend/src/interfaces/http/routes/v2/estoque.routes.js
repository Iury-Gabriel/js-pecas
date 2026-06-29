const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

function mapPart(p) {
  return {
    code: p.id,
    description: p.description,
    category: p.category,
    totalStock: p.totalStock,
    min: p.min,
    perStore: (p.stocks || []).map((s) => ({ storeName: s.storeName, uf: s.uf, qty: s.qty })),
    lastSales30d: p.lastSales30d,
    status: p.status,
    salesHistory: JSON.parse(p.salesHistoryJson || "[]"),
  }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const rows = await prisma.part.findMany({ include: { stocks: true } })
    const parts = rows.map(mapPart)
    res.json({
      parts,
      alerts: {
        ruptura: parts.filter((p) => p.status === "zerado"),
        baixo: parts.filter((p) => p.status === "baixo"),
        encalhado: parts.filter((p) => p.status === "encalhado"),
      },
    })
  })
)

router.get(
  "/:code",
  requireRequester,
  asyncHandler(async (req, res) => {
    const part = await prisma.part.findUnique({
      where: { id: req.params.code },
      include: { stocks: true },
    })
    if (!part) return res.status(404).json({ message: "Peça não encontrada." })
    res.json(mapPart(part))
  })
)

const transferSchema = z.object({
  fromStore: z.string().min(1),
  toStore: z.string().min(1),
  qty: z.number().int().positive(),
})

router.post(
  "/:code/transferencia",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = transferSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Dados de transferência inválidos." })
    }
    const { fromStore, toStore, qty } = parsed.data
    if (fromStore === toStore) {
      return res.status(400).json({ message: "Loja de origem e destino devem ser diferentes." })
    }

    const code = req.params.code
    const part = await prisma.part.findUnique({ where: { id: code }, include: { stocks: true } })
    if (!part) return res.status(404).json({ message: "Peça não encontrada." })

    const from = part.stocks.find((s) => s.storeName === fromStore)
    if (!from || from.qty < qty) {
      return res.status(400).json({ message: "Estoque insuficiente na loja de origem." })
    }

    await prisma.$transaction(async (tx) => {
      await tx.partStock.update({ where: { id: from.id }, data: { qty: from.qty - qty } })

      const to = part.stocks.find((s) => s.storeName === toStore)
      if (to) {
        await tx.partStock.update({ where: { id: to.id }, data: { qty: to.qty + qty } })
      } else {
        await tx.partStock.create({
          data: {
            id: `${code}-${toStore}-${Date.now()}`,
            partCode: code,
            storeName: toStore,
            uf: from.uf,
            qty,
          },
        })
      }
    })

    const updated = await prisma.part.findUnique({ where: { id: code }, include: { stocks: true } })
    res.json(mapPart(updated))
  })
)

module.exports = router
