const express = require("express")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { requireRequester } = require("../middlewares/requester")
const whatsapp = require("../../../infrastructure/external/whatsapp/whatsapp.service")
const aiClient = require("../../../infrastructure/external/ai/ai-client")
const { processInbound } = require("../../../application/services/inbound.service")

const router = express.Router()

// Webhook do provider de WhatsApp (sem auth — chamado pela operadora).
router.post(
  "/webhook",
  asyncHandler(async (req, res) => {
    const inbound = whatsapp.parseInboundWebhook(req.body)
    if (!inbound) return res.json({ ok: true, ignored: true })
    // Responde rápido; processa o fluxo de IA.
    processInbound({ ...inbound, autoReply: true }).catch((err) =>
      console.error("[whatsapp webhook] erro ao processar:", err.message)
    )
    res.json({ ok: true })
  })
)

router.get(
  "/status",
  requireRequester,
  asyncHandler(async (_req, res) => {
    const ai = await aiClient.getStatus()
    res.json({ ai, whatsapp: whatsapp.getStatus() })
  })
)

module.exports = router
