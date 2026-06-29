/**
 * Adapter da OpenAI (Chat Completions) via HTTP puro.
 * Mantido como drop-in para o spec do cliente (que pedia GPT-4o);
 * selecionável por AI_PROVIDER=openai.
 */
const OPENAI_URL = "https://api.openai.com/v1/chat/completions"

async function complete({ apiKey, model, system, messages, maxTokens = 1024, json = false }) {
  const chatMessages = []
  if (system) chatMessages.push({ role: "system", content: system })
  for (const m of messages) chatMessages.push({ role: m.role, content: m.content })

  const body = {
    model: model || "gpt-4o",
    messages: chatMessages,
    max_tokens: maxTokens,
    temperature: 0.3,
  }
  if (json) body.response_format = { type: "json_object" }

  const response = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new Error(`OpenAI ${response.status}: ${detail.slice(0, 300)}`)
  }

  const data = await response.json()
  return String(data.choices?.[0]?.message?.content || "").trim()
}

module.exports = { complete }
