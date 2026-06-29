const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

const PROMOTERS_NOT_APPROACHED = 80

function mapReferral(r) {
  return {
    id: r.id,
    referrer: r.referrer,
    referred: r.referred,
    storeName: r.storeName,
    status: r.status,
    saleValue: r.saleValue,
    benefit: r.benefit,
    date: r.date,
  }
}

function buildData(referrals) {
  const total = referrals.length
  const closed = referrals.filter((r) => r.status === "fechou")
  const conversionRate = total ? (closed.length / total) * 100 : 0
  const revenue = closed.reduce((s, r) => s + r.saleValue, 0)

  // topReferrers: agrupa por referrer
  const byReferrer = new Map()
  for (const r of referrals) {
    const cur = byReferrer.get(r.referrer) || { name: r.referrer, count: 0, closed: 0 }
    cur.count += 1
    if (r.status === "fechou") cur.closed += 1
    byReferrer.set(r.referrer, cur)
  }
  const topReferrers = [...byReferrer.values()]
    .map((r) => ({
      name: r.name,
      count: r.count,
      conversionRate: r.count ? (r.closed / r.count) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count)

  return {
    referrals: referrals.map(mapReferral),
    topReferrers,
    metrics: {
      total,
      conversionRate: Math.round(conversionRate * 10) / 10,
      revenue,
      promotersNotApproached: PROMOTERS_NOT_APPROACHED,
    },
  }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const referrals = await prisma.referral.findMany({ orderBy: { date: "desc" } })
    res.json(buildData(referrals))
  })
)

const patchSchema = z.object({
  status: z.enum(["negociacao", "fechou", "perdido"]),
  saleValue: z.number().optional(),
})

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "Dados inválidos." })
    }
    const { id } = req.params
    const existing = await prisma.referral.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: "Indicação não encontrada." })

    const { status } = parsed.data
    const data = { status }

    if (typeof parsed.data.saleValue === "number") {
      data.saleValue = parsed.data.saleValue
    } else if (status === "fechou" && existing.saleValue === 0) {
      // ao marcar fechou, seta um valor default se ainda estiver zerado
      data.saleValue = 4500
    }

    await prisma.referral.update({ where: { id }, data })

    const referrals = await prisma.referral.findMany({ orderBy: { date: "desc" } })
    res.json(buildData(referrals))
  })
)

module.exports = router
