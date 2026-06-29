const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { makeId } = require("../../../shared/utils/ids")
const { requireRequester } = require("../middlewares/requester")
const { scoreLead } = require("../../../domain/services/lead-scoring.service")

const router = express.Router()

const clienteDTO = z.object({
  name: z.string().min(2),
  cnpj: z.string().optional().default(""),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  cidade: z.string().optional().nullable(),
  estado: z.string().optional().nullable(),
  leadType: z.enum(["novo", "recorrente", "inativo", "fornecedor"]).optional(),
  leadStatus: z.enum(["lead", "ativo", "inativo", "perdido"]).optional(),
  urgencia: z.enum(["alta", "media", "baixa"]).optional(),
  origem: z.string().optional().nullable(),
  lojaId: z.string().optional().nullable(),
  vendedorId: z.string().optional().nullable(),
  totalCompras: z.number().optional(),
  comprasCount: z.number().int().optional(),
  ticketMedio: z.number().optional(),
  lastPurchaseAt: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
})

async function recomputeScore(clientId) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: { _count: { select: { vehicles: true } } },
  })
  if (!client) return
  const { score, urgencia } = scoreLead({
    leadType: client.leadType,
    fleetSize: client._count.vehicles,
    lastPurchaseAt: client.lastPurchaseAt,
    totalCompras: client.totalCompras,
  })
  await prisma.client.update({ where: { id: clientId }, data: { score, urgencia } })
  return { score, urgencia }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const { leadType, leadStatus, search } = req.query
    const where = {
      ...(leadType ? { leadType: String(leadType) } : {}),
      ...(leadStatus ? { leadStatus: String(leadStatus) } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: String(search) } },
              { phone: { contains: String(search) } },
              { cnpj: { contains: String(search) } },
            ],
          }
        : {}),
    }
    const clients = await prisma.client.findMany({
      where,
      orderBy: [{ score: "desc" }, { name: "asc" }],
      include: {
        loja: { select: { id: true, name: true } },
        vendedor: { select: { id: true, name: true } },
        _count: { select: { vehicles: true, quotes: true } },
      },
    })
    res.json(clients)
  })
)

router.get(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const client = await prisma.client.findUnique({
      where: { id: req.params.id },
      include: {
        loja: { select: { id: true, name: true } },
        vendedor: { select: { id: true, name: true } },
        vehicles: true,
        quotes: { orderBy: { createdAt: "desc" }, take: 20 },
        conversations: { orderBy: { lastMessageAt: "desc" }, take: 10 },
      },
    })
    if (!client) return res.status(404).json({ message: "Cliente não encontrado." })
    res.json(client)
  })
)

router.post(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = clienteDTO.parse(req.body)
    const created = await prisma.client.create({
      data: {
        id: makeId("cli"),
        ...data,
        createdAt: new Date(),
        lastPurchaseAt: data.lastPurchaseAt ? new Date(data.lastPurchaseAt) : null,
      },
    })
    await recomputeScore(created.id)
    const client = await prisma.client.findUnique({ where: { id: created.id } })
    res.status(201).json(client)
  })
)

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = clienteDTO.partial().parse(req.body)
    await prisma.client.update({
      where: { id: req.params.id },
      data: {
        ...data,
        ...(data.lastPurchaseAt !== undefined
          ? { lastPurchaseAt: data.lastPurchaseAt ? new Date(data.lastPurchaseAt) : null }
          : {}),
      },
    })
    await recomputeScore(req.params.id)
    const client = await prisma.client.findUnique({ where: { id: req.params.id } })
    res.json(client)
  })
)

router.delete(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    await prisma.client.delete({ where: { id: req.params.id } })
    res.status(204).send()
  })
)

module.exports = { router, recomputeScore }
