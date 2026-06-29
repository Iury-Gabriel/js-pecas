const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { makeId } = require("../../../shared/utils/ids")
const { hashPassword } = require("../../../shared/utils/password")
const { requireRequester } = require("../middlewares/requester")

const router = express.Router()

function publicUser(u) {
  const { password, ...rest } = u
  return rest
}

router.get(
  "/",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({ orderBy: { name: "asc" } })
    res.json(users.map(publicUser))
  })
)

router.post(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const d = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        password: z.string().min(3),
        role: z.string().optional().default("assistente"),
      })
      .parse(req.body)
    const user = await prisma.user.create({
      data: { id: makeId("usr"), name: d.name, email: d.email.toLowerCase(), password: hashPassword(d.password), role: d.role },
    })
    res.status(201).json(publicUser(user))
  })
)

router.patch(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const d = z
      .object({ name: z.string().optional(), email: z.string().email().optional(), role: z.string().optional(), password: z.string().optional() })
      .parse(req.body)
    const data = { ...d }
    if (data.email) data.email = data.email.toLowerCase()
    if (data.password) data.password = hashPassword(data.password)
    const user = await prisma.user.update({ where: { id: req.params.id }, data })
    res.json(publicUser(user))
  })
)

router.delete(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    await prisma.user.delete({ where: { id: req.params.id } })
    res.status(204).send()
  })
)

module.exports = router
