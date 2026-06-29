/**
 * Cliente de IA: resolve o provider ativo (anthropic | openai | mock) por env e
 * por IntegrationConfig (chave criptografada no banco, com prioridade sobre o env).
 */
const anthropicAdapter = require("./anthropic.adapter")
const openaiAdapter = require("./openai.adapter")
const { prisma } = require("../../database/prisma-client")
const { tryDecryptIntegrationSecret } = require("../../../shared/utils/integration-secret")

async function resolveKeyFromIntegration(provider) {
  try {
    const config = await prisma.integrationConfig.findUnique({ where: { provider } })
    if (!config || config.enabled === false) return ""
    const decrypted = tryDecryptIntegrationSecret(config.apiKey)
    return decrypted.ok ? decrypted.value : ""
  } catch {
    return ""
  }
}

async function getAiConfig() {
  const provider = String(process.env.AI_PROVIDER || "mock").trim().toLowerCase()

  if (provider === "anthropic") {
    const key = (await resolveKeyFromIntegration("anthropic")) || process.env.ANTHROPIC_API_KEY || ""
    return { provider, model: process.env.ANTHROPIC_MODEL || "claude-opus-4-8", apiKey: key, enabled: Boolean(key), adapter: anthropicAdapter }
  }
  if (provider === "openai") {
    const key = (await resolveKeyFromIntegration("openai")) || process.env.OPENAI_API_KEY || ""
    return { provider, model: process.env.OPENAI_MODEL || "gpt-4o", apiKey: key, enabled: Boolean(key), adapter: openaiAdapter }
  }
  return { provider: "mock", model: "mock", apiKey: "", enabled: false, adapter: null }
}

async function complete(opts) {
  const config = await getAiConfig()
  if (!config.enabled || !config.adapter) return null
  return config.adapter.complete({
    apiKey: config.apiKey,
    model: config.model,
    system: opts.system,
    messages: opts.messages,
    maxTokens: opts.maxTokens,
    json: opts.json,
  })
}

async function getStatus() {
  const config = await getAiConfig()
  return { provider: config.provider, model: config.model, enabled: config.enabled }
}

module.exports = { complete, getAiConfig, getStatus }
