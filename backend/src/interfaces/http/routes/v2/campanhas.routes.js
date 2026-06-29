const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

function mapCampaign(c) {
  return {
    id: c.id,
    name: c.name,
    segment: c.segment,
    channel: c.channel,
    sendDate: c.sendDate,
    status: c.status,
    metrics: {
      sent: c.metricSent,
      opened: c.metricOpened,
      responded: c.metricResponded,
      converted: c.metricConverted,
      revenue: c.metricRevenue,
    },
  }
}

async function meta(key, fallback) {
  const row = await prisma.meta.findUnique({ where: { key } })
  return row ? JSON.parse(row.valueJson) : fallback
}

// GET /api/campanhas -> Campaign[]
router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const rows = await prisma.campaign.findMany({ orderBy: { createdAt: "desc" } })
    res.json(rows.map(mapCampaign))
  })
)

// GET /api/campanhas/templates -> CampaignTemplate[]
router.get(
  "/templates",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const rows = await prisma.campaignTemplate.findMany({ orderBy: { name: "asc" } })
    res.json(rows.map((t) => ({ id: t.id, name: t.name, type: t.type, body: t.body })))
  })
)

// GET /api/campanhas/calendar -> Meta "campaign.calendar"
router.get(
  "/calendar",
  requireRequester,
  asyncHandler(async (_req, res) => {
    res.json(await meta("campaign.calendar", []))
  })
)

const createSchema = z.object({
  name: z.string().min(1),
  segment: z.string().min(1),
  channel: z.enum(["whatsapp", "email", "ambos"]),
})

// POST /api/campanhas -> cria Campaign
router.post(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Dados inválidos para criar campanha." })
    }
    const { name, segment, channel } = parsed.data
    const today = new Date().toISOString().slice(0, 10)
    const created = await prisma.campaign.create({
      data: {
        id: `cmp-${Date.now()}`,
        name,
        segment,
        channel,
        sendDate: today,
        status: "agendada",
        metricSent: 0,
        metricOpened: 0,
        metricResponded: 0,
        metricConverted: 0,
        metricRevenue: 0,
      },
    })
    res.status(201).json(mapCampaign(created))
  })
)

const patchSchema = z.object({
  status: z.enum(["rascunho", "agendada", "em_andamento", "concluida"]),
})

// PATCH /api/campanhas/:id { status }
router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Status inválido." })
    }
    const exists = await prisma.campaign.findUnique({ where: { id: req.params.id } })
    if (!exists) return res.status(404).json({ message: "Campanha não encontrada." })

    const updated = await prisma.campaign.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    })
    res.json(mapCampaign(updated))
  })
)

module.exports = router
