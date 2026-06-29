const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { makeId } = require("../../../shared/utils/ids")
const { requireRequester } = require("../middlewares/requester")

const router = express.Router()

const vehicleDTO = z.object({
  clientId: z.string().min(1),
  placa: z.string().optional().nullable(),
  marca: z.string().min(1),
  modelo: z.string().min(1),
  ano: z.number().int().optional().nullable(),
  tipo: z.string().optional().nullable(),
  kmEstimada: z.number().int().optional().nullable(),
  lastServiceAt: z.string().optional().nullable(),
})

router.get(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const clientId = req.query.clientId ? String(req.query.clientId) : undefined
    const vehicles = await prisma.vehicle.findMany({
      where: clientId ? { clientId } : {},
      orderBy: { createdAt: "desc" },
      include: { client: { select: { id: true, name: true } } },
    })
    res.json(vehicles)
  })
)

router.post(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = vehicleDTO.parse(req.body)
    const vehicle = await prisma.vehicle.create({
      data: {
        id: makeId("veh"),
        ...data,
        lastServiceAt: data.lastServiceAt ? new Date(data.lastServiceAt) : null,
      },
    })
    res.status(201).json(vehicle)
  })
)

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = vehicleDTO.partial().parse(req.body)
    const vehicle = await prisma.vehicle.update({
      where: { id: req.params.id },
      data: {
        ...data,
        ...(data.lastServiceAt !== undefined
          ? { lastServiceAt: data.lastServiceAt ? new Date(data.lastServiceAt) : null }
          : {}),
      },
    })
    res.json(vehicle)
  })
)

router.delete(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    await prisma.vehicle.delete({ where: { id: req.params.id } })
    res.status(204).send()
  })
)

module.exports = router
