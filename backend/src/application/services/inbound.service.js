/**
 * Processamento de mensagens recebidas no WhatsApp (simulador e webhook real).
 * Fluxo: persistir entrada → classificar (IA) → pontuar (scoring) →
 * responder (IA) → enviar (WhatsApp) → escalar se urgência alta.
 */
const { prisma } = require("../../infrastructure/database/prisma-client")
const { makeId } = require("../../shared/utils/ids")
const aiService = require("./ai.service")
const whatsapp = require("../../infrastructure/external/whatsapp/whatsapp.service")
const { scoreLead } = require("../../domain/services/lead-scoring.service")

async function addMessage(conversationId, { direction, sender, content, meta }) {
  return prisma.message.create({
    data: {
      id: makeId("msg"),
      conversationId,
      direction,
      sender,
      content,
      metaJson: meta ? JSON.stringify(meta) : undefined,
    },
  })
}

async function findOrCreateClientByPhone(phone, name) {
  const digits = whatsapp.normalizePhone(phone)
  let client = await prisma.client.findFirst({
    where: { phone: { contains: digits.slice(-8) } },
  })
  if (!client) {
    client = await prisma.client.create({
      data: {
        id: makeId("cli"),
        name: name || `Lead ${digits.slice(-4)}`,
        cnpj: "",
        phone: digits,
        leadType: "novo",
        leadStatus: "lead",
        origem: "whatsapp",
        lastContactAt: new Date(),
      },
    })
  }
  return client
}

async function findOrCreateConversation(client, phone) {
  const digits = whatsapp.normalizePhone(phone)
  let convo = await prisma.conversation.findFirst({
    where: { phone: digits, status: { not: "fechada" } },
    orderBy: { lastMessageAt: "desc" },
  })
  if (!convo) {
    convo = await prisma.conversation.create({
      data: {
        id: makeId("conv"),
        clientId: client?.id || null,
        phone: digits,
        contactName: client?.name || null,
        channel: "whatsapp",
        status: "aberta",
        handledBy: "ia",
        leadType: client?.leadType || "novo",
      },
    })
  }
  return convo
}

async function processInbound({ phone, name, text, autoReply = true }) {
  const client = await findOrCreateClientByPhone(phone, name)
  const convo = await findOrCreateConversation(client, phone)

  await addMessage(convo.id, { direction: "inbound", sender: "cliente", content: text })

  const classification = await aiService.classifyInbound({ text, client })

  const fleet = await prisma.vehicle.count({ where: { clientId: client.id } })
  const { score, urgencia } = scoreLead({
    leadType: client.leadType,
    intent: classification.intent,
    fleetSize: fleet,
    lastPurchaseAt: client.lastPurchaseAt,
    totalCompras: client.totalCompras,
    fast: true,
  })

  const shouldEscalate = urgencia === "alta" || classification.intent === "reclamacao"

  await prisma.conversation.update({
    where: { id: convo.id },
    data: {
      intent: classification.intent,
      leadType: classification.leadType || client.leadType,
      summary: classification.summary,
      score,
      urgencia,
      unread: { increment: 1 },
      lastMessageAt: new Date(),
      ...(shouldEscalate ? { status: "escalada", handledBy: "humano" } : {}),
    },
  })

  await prisma.client.update({
    where: { id: client.id },
    data: { lastContactAt: new Date(), urgencia, score },
  })

  const outbound = []

  if (autoReply && !shouldEscalate) {
    const history = await prisma.message.findMany({
      where: { conversationId: convo.id },
      orderBy: { createdAt: "asc" },
    })
    const reply = await aiService.generateReply({ client, history, text })
    const sent = await whatsapp.sendMessage({ to: phone, text: reply })
    const msg = await addMessage(convo.id, {
      direction: "outbound",
      sender: "ia",
      content: reply,
      meta: { whatsapp: sent },
    })
    outbound.push(msg)
    await prisma.conversation.update({
      where: { id: convo.id },
      data: { status: "aguardando_cliente", lastMessageAt: new Date() },
    })
  } else if (shouldEscalate) {
    await addMessage(convo.id, {
      direction: "outbound",
      sender: "sistema",
      content: `⚠️ Lead com urgência ${urgencia} (score ${score}) — escalado para atendimento humano.`,
    })
  }

  const conversation = await prisma.conversation.findUnique({
    where: { id: convo.id },
    include: { client: true, messages: { orderBy: { createdAt: "asc" } } },
  })

  return { conversation, classification, score, urgencia, escalated: shouldEscalate, outbound }
}

module.exports = {
  processInbound,
  addMessage,
  findOrCreateClientByPhone,
  findOrCreateConversation,
}
