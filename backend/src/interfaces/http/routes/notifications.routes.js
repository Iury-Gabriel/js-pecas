const express = require("express")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { requireRequester } = require("../middlewares/requester")

const router = express.Router()

router.get(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const onlyUnread = req.query.onlyUnread === "true"
    const limit = req.query.limit ? Number(req.query.limit) : 50
    const items = await prisma.notification.findMany({
      where: { userId: req.requester.id, ...(onlyUnread ? { isRead: false } : {}) },
      orderBy: { createdAt: "desc" },
      take: limit,
    })
    res.json(items)
  })
)

router.get(
  "/unread-count",
  requireRequester,
  asyncHandler(async (req, res) => {
    const unread = await prisma.notification.count({ where: { userId: req.requester.id, isRead: false } })
    res.json({ unread })
  })
)

router.patch(
  "/:id/read",
  requireRequester,
  asyncHandler(async (req, res) => {
    const n = await prisma.notification.update({ where: { id: req.params.id }, data: { isRead: true, readAt: new Date() } })
    res.json(n)
  })
)

router.patch(
  "/read-all",
  requireRequester,
  asyncHandler(async (req, res) => {
    const r = await prisma.notification.updateMany({ where: { userId: req.requester.id, isRead: false }, data: { isRead: true, readAt: new Date() } })
    res.json({ updatedCount: r.count })
  })
)

module.exports = router
