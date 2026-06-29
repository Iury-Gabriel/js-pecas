const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { requireRequester } = require("../middlewares/requester")
const aiClient = require("../../../infrastructure/external/ai/ai-client")
const whatsapp = require("../../../infrastructure/external/whatsapp/whatsapp.service")
const { encryptIntegrationSecret, tryDecryptIntegrationSecret } = require("../../../shared/utils/integration-secret")

const router = express.Router()
const SUPPORTED = new Set(["anthropic", "openai"])
const isManagement = (role) => ["admin", "gestor"].includes(role)

router.get(
  "/status",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const ai = await aiClient.getStatus()
    res.json({ ai, whatsapp: whatsapp.getStatus() })
  })
)

router.get(
  "/:provider",
  requireRequester,
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider).toLowerCase()
    if (!SUPPORTED.has(provider)) return res.status(404).json({ message: "Integração não encontrada." })
    const config = await prisma.integrationConfig.findUnique({ where: { provider } })
    const decrypted = tryDecryptIntegrationSecret(config?.apiKey)
    res.json({ provider, enabled: config?.enabled ?? false, hasKey: decrypted.hasStoredValue })
  })
)

router.patch(
  "/:provider",
  requireRequester,
  asyncHandler(async (req, res) => {
    if (!isManagement(req.requester.role)) return res.status(403).json({ message: "Sem permissão." })
    const provider = String(req.params.provider).toLowerCase()
    if (!SUPPORTED.has(provider)) return res.status(404).json({ message: "Integração não encontrada." })
    const data = z.object({ apiKey: z.string().optional().nullable(), enabled: z.boolean().optional() }).parse(req.body)
    const apiKeyInput = data.apiKey === undefined ? undefined : String(data.apiKey || "").trim()
    const nextApiKey =
      apiKeyInput === undefined ? undefined : apiKeyInput ? encryptIntegrationSecret(apiKeyInput) : null
    const enabled = data.enabled === undefined ? Boolean(apiKeyInput) : data.enabled

    await prisma.integrationConfig.upsert({
      where: { provider },
      create: { provider, apiKey: nextApiKey ?? null, enabled },
      update: { ...(nextApiKey !== undefined ? { apiKey: nextApiKey } : {}), enabled },
    })

    const config = await prisma.integrationConfig.findUnique({ where: { provider } })
    const decrypted = tryDecryptIntegrationSecret(config?.apiKey)
    res.json({ provider, enabled: config?.enabled ?? false, hasKey: decrypted.hasStoredValue })
  })
)

module.exports = router
