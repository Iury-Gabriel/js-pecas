const express = require("express")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

async function meta(key, fallback) {
  const row = await prisma.meta.findUnique({ where: { key } })
  return row ? JSON.parse(row.valueJson) : fallback
}

function mapEntry(e) {
  return {
    id: e.id,
    name: e.name,
    company: e.company,
    lastPurchase: e.lastPurchase,
    totalPurchased: e.totalPurchased,
    stage: e.stage,
    status: e.status,
  }
}

function mapGroup(g) {
  return {
    key: g.key,
    label: g.label,
    range: g.range,
    activeMessage: g.activeMessage,
    messagePreview: g.messagePreview,
    responseRateByStage: JSON.parse(g.responseRateByStageJson || "[]"),
    clients: (g.entries || []).map(mapEntry),
  }
}

async function buildReengagementData() {
  const [totals, funnel, groupRows] = await Promise.all([
    meta("reengagement.totals", {
      totalInactive: 0,
      byTime: { a: 0, b: 0, c: 0 },
      activeNow: 0,
      reactivatedMonth: 0,
    }),
    meta("reengagement.funnel", []),
    prisma.reengGroup.findMany({ include: { entries: true } }),
  ])

  const byKey = {}
  for (const g of groupRows) byKey[g.key] = mapGroup(g)

  const emptyGroup = (key) => ({
    key,
    label: key,
    range: "",
    activeMessage: "",
    messagePreview: "",
    responseRateByStage: [],
    clients: [],
  })

  return {
    totals,
    funnel,
    groups: {
      A: byKey.A || emptyGroup("A"),
      B: byKey.B || emptyGroup("B"),
      C: byKey.C || emptyGroup("C"),
    },
  }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    res.json(await buildReengagementData())
  })
)

router.post(
  "/run",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const pending = await prisma.reengEntry.findMany({
      where: { status: "nao_respondeu" },
      select: { id: true, stage: true },
    })

    await Promise.all(
      pending
        .filter((e) => e.stage < 4)
        .map((e) =>
          prisma.reengEntry.update({
            where: { id: e.id },
            data: { stage: e.stage + 1 },
          })
        )
    )

    res.json(await buildReengagementData())
  })
)

module.exports = router
