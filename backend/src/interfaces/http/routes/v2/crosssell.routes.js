const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

function mapOp(o) {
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

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const ops = await prisma.crossSellOp.findMany({ orderBy: { estimatedValue: "desc" } })
    res.json(ops.map(mapOp))
  })
)

const patchSchema = z.object({
  status: z.enum(["identificada", "abordagem", "convertida", "descartada"]),
})

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "status inválido" })
    }

    const existing = await prisma.crossSellOp.findUnique({ where: { id: req.params.id } })
    if (!existing) {
      return res.status(404).json({ error: "oportunidade não encontrada" })
    }

    const updated = await prisma.crossSellOp.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    })
    res.json(mapOp(updated))
  })
)

module.exports = router
