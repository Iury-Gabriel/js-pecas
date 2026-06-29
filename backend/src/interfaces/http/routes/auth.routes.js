const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { env } = require("../../../infrastructure/config/env")
const { verifyPassword, hashPassword, isHashedPassword } = require("../../../shared/utils/password")
const { createAppAuthToken } = require("../../../shared/utils/external-api-key")
const { requireRequester } = require("../middlewares/requester")

const router = express.Router()

function publicUser(u) {
  const { password, ...rest } = u
  return rest
}

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = z
      .object({ email: z.string().email(), password: z.string().min(3) })
      .parse(req.body)

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } })
    if (!user || !verifyPassword(password, user.password)) {
      return res.status(401).json({ message: "E-mail ou senha inválidos." })
    }
    if (!isHashedPassword(user.password)) {
      await prisma.user.update({ where: { id: user.id }, data: { password: hashPassword(password) } })
    }

    const { token, expiresAt, generatedAt } = createAppAuthToken({
      userId: user.id,
      secret: env.authJwtSecret,
      expiresInDays: env.authJwtTokenDays,
    })

    res.json({
      user: publicUser(user),
      accessToken: token,
      tokenType: "Bearer",
      expiresAt,
      generatedAt,
      expiresInDays: env.authJwtTokenDays,
    })
  })
)

// Presença (no-op — mantém compatibilidade com o front)
router.patch(
  "/presence",
  requireRequester,
  asyncHandler(async (req, res) => {
    res.json({ ...req.requester, isOnline: true, lastSeenAt: new Date().toISOString() })
  })
)

module.exports = router
