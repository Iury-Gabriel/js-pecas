/**
 * Adapter da Anthropic (Claude) via HTTP puro (fetch nativo do Node 18+).
 * Sem SDK para manter o backend livre de dependências extras e com uma
 * camada HTTP uniforme entre os providers de IA.
 */
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
const ANTHROPIC_VERSION = "2023-06-01"

async function complete({ apiKey, model, system, messages, maxTokens = 1024, json = false }) {
  const sys = json
    ? `${system || ""}\n\nResponda APENAS com um JSON válido, sem texto antes ou depois, sem blocos de código markdown.`
    : system || ""

  // Opus 4.8 / 4.7 rejeitam temperature/top_p (400). Não enviamos parâmetros de sampling.
  const body = {
    model: model || "claude-opus-4-8",
    max_tokens: maxTokens,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
  }
  if (sys) body.system = sys

  const response = await fetch(ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new Error(`Anthropic ${response.status}: ${detail.slice(0, 300)}`)
  }

  const data = await response.json()
  if (data.stop_reason === "refusal") {
    throw new Error("Anthropic recusou a solicitação (stop_reason=refusal).")
  }

  const text = Array.isArray(data.content)
    ? data.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("")
        .trim()
    : ""

  return text
}

module.exports = { complete }
