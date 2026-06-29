const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { makeId } = require("../../../shared/utils/ids")
const { requireRequester } = require("../middlewares/requester")

const router = express.Router()

const lojaDTO = z.object({
  name: z.string().min(2),
  codigo: z.string().optional().nullable(),
  cidade: z.string().min(2),
  estado: z.string().min(2).max(2),
  telefone: z.string().optional().nullable(),
  gerenteId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
})

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const lojas = await prisma.loja.findMany({
      orderBy: { name: "asc" },
      include: {
        gerente: { select: { id: true, name: true } },
        _count: { select: { membros: true, clients: true } },
      },
    })
    res.json(lojas)
  })
)

router.post(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = lojaDTO.parse(req.body)
    const loja = await prisma.loja.create({
      data: { id: makeId("loja"), ...data, estado: data.estado.toUpperCase() },
    })
    res.status(201).json(loja)
  })
)

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = lojaDTO.partial().parse(req.body)
    if (data.estado) data.estado = data.estado.toUpperCase()
    const loja = await prisma.loja.update({ where: { id: req.params.id }, data })
    res.json(loja)
  })
)

router.delete(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    await prisma.loja.delete({ where: { id: req.params.id } })
    res.status(204).send()
  })
)

module.exports = router
