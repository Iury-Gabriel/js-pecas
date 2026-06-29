const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { makeId } = require("../../../shared/utils/ids")
const { requireRequester } = require("../middlewares/requester")

const router = express.Router()

const productDTO = z.object({
  sku: z.string().min(1),
  name: z.string().min(2),
  categoria: z.string().min(2),
  marca: z.string().optional().nullable(),
  preco: z.number().min(0).optional(),
  estoque: z.number().int().min(0).optional(),
  unidade: z.string().optional(),
  descricao: z.string().optional().nullable(),
  companionSkus: z.array(z.string()).optional(),
  intervaloKm: z.number().int().optional().nullable(),
  intervaloDias: z.number().int().optional().nullable(),
  isActive: z.boolean().optional(),
})

function toResponse(p) {
  return {
    ...p,
    companionSkus: p.companionSkusJson ? JSON.parse(p.companionSkusJson) : [],
  }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const search = String(req.query.search || "").trim()
    const where = search
      ? {
          OR: [
            { name: { contains: search } },
            { sku: { contains: search } },
            { categoria: { contains: search } },
          ],
        }
      : {}
    const products = await prisma.product.findMany({ where, orderBy: { name: "asc" } })
    res.json(products.map(toResponse))
  })
)

router.post(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = productDTO.parse(req.body)
    const { companionSkus, ...rest } = data
    const product = await prisma.product.create({
      data: {
        id: makeId("prod"),
        ...rest,
        companionSkusJson: companionSkus ? JSON.stringify(companionSkus) : null,
      },
    })
    res.status(201).json(toResponse(product))
  })
)

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = productDTO.partial().parse(req.body)
    const { companionSkus, ...rest } = data
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        ...(companionSkus !== undefined
          ? { companionSkusJson: companionSkus ? JSON.stringify(companionSkus) : null }
          : {}),
      },
    })
    res.json(toResponse(product))
  })
)

router.delete(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    await prisma.product.delete({ where: { id: req.params.id } })
    res.status(204).send()
  })
)

module.exports = router
