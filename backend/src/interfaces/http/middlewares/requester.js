const { prisma } = require("../../../infrastructure/database/prisma-client")
const { env } = require("../../../infrastructure/config/env")
const { verifyAppAuthToken } = require("../../../shared/utils/external-api-key")

function extractBearer(headerValue) {
  if (!headerValue || typeof headerValue !== "string") return null
  const [scheme, token] = headerValue.split(" ")
  if (!scheme || !token || scheme.toLowerCase() !== "bearer") return null
  return token.trim()
}

async function resolveRequester(req, _res, next) {
  try {
    const token = extractBearer(req.header("authorization"))
    if (!token) {
      req.requester = null
      return next()
    }
    let payload
    try {
      payload = verifyAppAuthToken(token, env.authJwtSecret)
    } catch {
      req.requester = null
      return next()
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, role: true, avatar: true },
    })
    req.requester = user || null
    return next()
  } catch {
    req.requester = null
    return next()
  }
}

function requireRequester(req, res, next) {
  if (!req.requester) return res.status(401).json({ message: "Não autenticado." })
  next()
}

module.exports = { resolveRequester, requireRequester }
