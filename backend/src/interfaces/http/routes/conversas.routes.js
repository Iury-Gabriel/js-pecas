const express = require("express")
const { z } = require("zod")
const { prisma } = require("../../../infrastructure/database/prisma-client")
const { asyncHandler } = require("../../../shared/utils/async-handler")
const { requireRequester } = require("../middlewares/requester")
const aiService = require("../../../application/services/ai.service")
const whatsapp = require("../../../infrastructure/external/whatsapp/whatsapp.service")
const { processInbound, addMessage } = require("../../../application/services/inbound.service")

const router = express.Router()

// Lista de conversas (inbox)
router.get(
  "/",
  requireRequester,
  asyncHandler(async (req, res) => {
    const { status } = req.query
    const conversations = await prisma.conversation.findMany({
      where: status ? { status: String(status) } : {},
      orderBy: { lastMessageAt: "desc" },
      include: {
        client: { select: { id: true, name: true, leadType: true, score: true } },
        vendedor: { select: { id: true, name: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    })
    res.json(conversations)
  })
)

// Conversa + mensagens
router.get(
  "/:id",
  requireRequester,
  asyncHandler(async (req, res) => {
    const conversation = await prisma.conversation.findUnique({
      where: { id: req.params.id },
      include: {
        client: true,
        vendedor: { select: { id: true, name: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    })
    if (!conversation) return res.status(404).json({ message: "Conversa não encontrada." })
    await prisma.conversation.update({ where: { id: conversation.id }, data: { unread: 0 } })
    res.json(conversation)
  })
)

// Simulador de mensagem recebida (driver do fluxo de IA ponta a ponta)
const simulateDTO = z.object({
  phone: z.string().min(6),
  name: z.string().optional().nullable(),
  text: z.string().min(1),
  autoReply: z.boolean().optional().default(true),
})

router.post(
  "/simulate",
  requireRequester,
  asyncHandler(async (req, res) => {
    const data = simulateDTO.parse(req.body)
    const result = await processInbound(data)
    res.status(201).json(result)
  })
)

// Resposta manual (vendedor humano)
router.post(
  "/:id/messages",
  requireRequester,
  asyncHandler(async (req, res) => {
    const text = z.object({ text: z.string().min(1) }).parse(req.body).text
    const convo = await prisma.conversation.findUnique({ where: { id: req.params.id } })
    if (!convo) return res.status(404).json({ message: "Conversa não encontrada." })

    const sent = await whatsapp.sendMessage({ to: convo.phone, text })
    const msg = await addMessage(convo.id, {
      direction: "outbound",
      sender: "vendedor",
      content: text,
      meta: { whatsapp: sent, vendedorId: req.requester.id },
    })
    await prisma.conversation.update({
      where: { id: convo.id },
      data: {
        handledBy: "humano",
        vendedorId: req.requester.id,
        status: "aguardando_cliente",
        lastMessageAt: new Date(),
      },
    })
    res.status(201).json(msg)
  })
)

// Gatilho manual de resposta por IA
router.post(
  "/:id/ai-reply",
  requireRequester,
  asyncHandler(async (req, res) => {
    const convo = await prisma.conversation.findUnique({
      where: { id: req.params.id },
      include: { client: true },
    })
    if (!convo) return res.status(404).json({ message: "Conversa não encontrada." })
    const history = await prisma.message.findMany({
      where: { conversationId: convo.id },
      orderBy: { createdAt: "asc" },
    })
    const lastInbound = [...history].reverse().find((m) => m.sender === "cliente")
    const reply = await aiService.generateReply({
      client: convo.client,
      history,
      text: lastInbound?.content || "",
    })
    const sent = await whatsapp.sendMessage({ to: convo.phone, text: reply })
    const msg = await addMessage(convo.id, {
      direction: "outbound",
      sender: "ia",
      content: reply,
      meta: { whatsapp: sent },
    })
    await prisma.conversation.update({
      where: { id: convo.id },
      data: { status: "aguardando_cliente", lastMessageAt: new Date() },
    })
    res.status(201).json(msg)
  })
)

// Escalar para humano
router.post(
  "/:id/escalate",
  requireRequester,
  asyncHandler(async (req, res) => {
    const vendedorId = req.body?.vendedorId || req.requester.id
    const convo = await prisma.conversation.update({
      where: { id: req.params.id },
      data: { status: "escalada", handledBy: "humano", vendedorId },
    })
    res.json(convo)
  })
)

// Fechar conversa
router.post(
  "/:id/close",
  requireRequester,
  asyncHandler(async (req, res) => {
    const convo = await prisma.conversation.update({
      where: { id: req.params.id },
      data: { status: "fechada" },
    })
    res.json(convo)
  })
)

module.exports = router
