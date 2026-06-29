const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../../shared/utils/async-handler")
const { requireRequester } = require("../../middlewares/requester")

const router = express.Router()

// Ordem dos meses usada no front (MESES_12)
const MESES_12 = ["jul", "ago", "set", "out", "nov", "dez", "jan", "fev", "mar", "abr", "mai", "jun"]
const MES_NUM_TO_ABBR = {
  "01": "jan",
  "02": "fev",
  "03": "mar",
  "04": "abr",
  "05": "mai",
  "06": "jun",
  "07": "jul",
  "08": "ago",
  "09": "set",
  10: "out",
  11: "nov",
  12: "dez",
}

function npsScore(rows) {
  if (!rows.length) return 0
  const prom = rows.filter((r) => r.score >= 9).length
  const detr = rows.filter((r) => r.score <= 6).length
  return Math.round(((prom - detr) / rows.length) * 100)
}

function mapResponse(r) {
  return {
    id: r.id,
    clientName: r.clientName,
    storeName: r.storeName,
    sellerName: r.sellerName,
    score: r.score,
    comment: r.comment,
    date: r.date,
    category: r.category,
    actionStatus: r.actionStatus,
  }
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const [rows, stores] = await Promise.all([
      prisma.npsResponse.findMany(),
      prisma.store.findMany({ select: { name: true, uf: true } }),
    ])

    const total = rows.length
    const promoters = rows.filter((r) => r.score >= 9).length
    const detractors = rows.filter((r) => r.score <= 6).length
    const neutrals = total - promoters - detractors

    const pct = (n) => (total ? Math.round((n / total) * 100) : 0)
    const overall = npsScore(rows)

    // monthlyEvolution: agrupa por mes (YYYY-MM -> abrev), ordena por MESES_12
    const byMonthAbbr = new Map()
    for (const r of rows) {
      const mm = typeof r.date === "string" ? r.date.slice(5, 7) : ""
      const abbr = MES_NUM_TO_ABBR[mm]
      if (!abbr) continue
      if (!byMonthAbbr.has(abbr)) byMonthAbbr.set(abbr, [])
      byMonthAbbr.get(abbr).push(r)
    }
    const monthlyEvolution = MESES_12.filter((m) => byMonthAbbr.has(m)).map((m) => ({
      month: m,
      nps: npsScore(byMonthAbbr.get(m)),
    }))

    // variationVsPrev: NPS do ultimo mes com dados vs o penultimo
    let variationVsPrev = 0
    if (monthlyEvolution.length >= 2) {
      const last = monthlyEvolution[monthlyEvolution.length - 1]
      const prev = monthlyEvolution[monthlyEvolution.length - 2]
      variationVsPrev = last.nps - prev.nps
    }

    // byStore: media por storeName (com uf)
    const ufByStore = new Map(stores.map((s) => [s.name, s.uf]))
    const byStoreMap = new Map()
    for (const r of rows) {
      if (!byStoreMap.has(r.storeName)) byStoreMap.set(r.storeName, [])
      byStoreMap.get(r.storeName).push(r)
    }
    const byStore = Array.from(byStoreMap.entries())
      .map(([storeName, list]) => ({
        storeName,
        uf: ufByStore.get(storeName) || "",
        nps: npsScore(list),
      }))
      .sort((a, b) => b.nps - a.nps)

    // byCategory: media por category
    const byCategoryMap = new Map()
    for (const r of rows) {
      if (!byCategoryMap.has(r.category)) byCategoryMap.set(r.category, [])
      byCategoryMap.get(r.category).push(r)
    }
    const byCategory = Array.from(byCategoryMap.entries())
      .map(([category, list]) => ({ category, nps: npsScore(list) }))
      .sort((a, b) => b.nps - a.nps)

    // responses: todas, ordenadas por data desc
    const responses = [...rows]
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .map(mapResponse)

    res.json({
      overall,
      promoters,
      neutrals,
      detractors,
      promotersPct: pct(promoters),
      neutralsPct: pct(neutrals),
      detractorsPct: pct(detractors),
      totalResponses: total,
      variationVsPrev,
      monthlyEvolution,
      byStore,
      byCategory,
      responses,
    })
  })
)

const patchSchema = z.object({
  actionStatus: z.enum(["pendente", "tomou_acao"]),
})

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const parsed = patchSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: "actionStatus inválido." })
    }

    const existing = await prisma.npsResponse.findUnique({ where: { id: req.params.id } })
    if (!existing) {
      return res.status(404).json({ message: "Resposta de NPS não encontrada." })
    }

    const updated = await prisma.npsResponse.update({
      where: { id: req.params.id },
      data: { actionStatus: parsed.data.actionStatus },
    })

    res.json(mapResponse(updated))
  })
)

module.exports = router
