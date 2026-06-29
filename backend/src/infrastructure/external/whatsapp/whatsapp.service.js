/**
 * Serviço de WhatsApp do JS Peças.
 *
 * Abstrai o provider de envio (simulator | zapi | evolution | meta). O
 * "simulator" não chama nada externo — apenas registra e devolve um id falso,
 * permitindo demonstrar todo o fluxo localmente sem credenciais. Os adapters
 * reais (Z-API / Evolution) entram por env quando houver credenciais.
 */
const { makeId } = require("../../../shared/utils/ids")

function getConfig() {
  return {
    provider: String(process.env.WHATSAPP_PROVIDER || "simulator").trim().toLowerCase(),
    zapi: {
      instanceId: process.env.ZAPI_INSTANCE_ID || "",
      token: process.env.ZAPI_TOKEN || "",
      clientToken: process.env.ZAPI_CLIENT_TOKEN || "",
    },
    evolution: {
      baseUrl: process.env.EVOLUTION_BASE_URL || "",
      instance: process.env.EVOLUTION_INSTANCE || "",
      apiKey: process.env.EVOLUTION_API_KEY || "",
    },
  }
}

function normalizePhone(phone) {
  return String(phone || "").replace(/\D/g, "")
}

async function sendViaZapi(cfg, { to, text }) {
  const url = `https://api.z-api.io/instances/${cfg.zapi.instanceId}/token/${cfg.zapi.token}/send-text`
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cfg.zapi.clientToken ? { "client-token": cfg.zapi.clientToken } : {}),
    },
    body: JSON.stringify({ phone: normalizePhone(to), message: text }),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new Error(`Z-API ${response.status}: ${detail.slice(0, 200)}`)
  }
  const data = await response.json().catch(() => ({}))
  return { ok: true, provider: "zapi", id: data.messageId || data.id || makeId("wamsg"), simulated: false }
}

async function sendViaEvolution(cfg, { to, text }) {
  const base = cfg.evolution.baseUrl.replace(/\/$/, "")
  const url = `${base}/message/sendText/${cfg.evolution.instance}`
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: cfg.evolution.apiKey },
    body: JSON.stringify({ number: normalizePhone(to), text }),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new Error(`Evolution ${response.status}: ${detail.slice(0, 200)}`)
  }
  const data = await response.json().catch(() => ({}))
  return { ok: true, provider: "evolution", id: data?.key?.id || makeId("wamsg"), simulated: false }
}

/**
 * Envia uma mensagem de texto. Se o provider real não estiver configurado,
 * cai para o simulador (não bloqueia a demo).
 */
async function sendMessage({ to, text }) {
  const cfg = getConfig()
  try {
    if (cfg.provider === "zapi" && cfg.zapi.instanceId && cfg.zapi.token) {
      return await sendViaZapi(cfg, { to, text })
    }
    if (cfg.provider === "evolution" && cfg.evolution.baseUrl && cfg.evolution.instance) {
      return await sendViaEvolution(cfg, { to, text })
    }
  } catch (error) {
    // Falha no provider real: registra e simula para não interromper o fluxo.
    return {
      ok: true,
      provider: "simulator",
      id: makeId("wamsg"),
      simulated: true,
      providerError: error.message,
    }
  }
  return { ok: true, provider: "simulator", id: makeId("wamsg"), simulated: true }
}

/**
 * Normaliza payloads de webhook dos diferentes providers para
 * { from, name, text }. Retorna null se não for uma mensagem de texto recebida.
 */
function parseInboundWebhook(body) {
  if (!body || typeof body !== "object") return null

  // Z-API
  if (body.phone && (body.text?.message || body.message)) {
    return {
      from: normalizePhone(body.phone),
      name: body.senderName || body.chatName || null,
      text: body.text?.message || body.message,
    }
  }

  // Evolution API
  if (body.data?.key?.remoteJid) {
    const msg = body.data.message
    const text = msg?.conversation || msg?.extendedTextMessage?.text
    if (!text) return null
    return {
      from: normalizePhone(body.data.key.remoteJid.split("@")[0]),
      name: body.data.pushName || null,
      text,
    }
  }

  // Genérico { from, text, name }
  if (body.from && body.text) {
    return { from: normalizePhone(body.from), name: body.name || null, text: body.text }
  }

  return null
}

function getStatus() {
  const cfg = getConfig()
  const configured =
    (cfg.provider === "zapi" && Boolean(cfg.zapi.instanceId && cfg.zapi.token)) ||
    (cfg.provider === "evolution" && Boolean(cfg.evolution.baseUrl && cfg.evolution.instance))
  return { provider: cfg.provider, configured, simulated: !configured }
}

module.exports = { sendMessage, parseInboundWebhook, getStatus, normalizePhone }
