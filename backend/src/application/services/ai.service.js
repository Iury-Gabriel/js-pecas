/**
 * Serviço de IA do JS Peças.
 *
 * Cada método tenta usar o LLM configurado (Claude/OpenAI). Se não houver
 * provider/chave (AI_PROVIDER=mock) ou ocorrer erro, cai num fallback
 * heurístico determinístico — assim o sistema é 100% demonstrável offline.
 */
const aiClient = require("../../infrastructure/external/ai/ai-client")

const PERSONA = `Você é o assistente de vendas da JS Peças, distribuidora de autopeças de linha pesada (caminhões, carretas, ônibus, máquinas).
Atenda no WhatsApp de forma humanizada, objetiva e cordial, em português do Brasil.
Nunca pareça um robô. Faça no máximo 2 perguntas por mensagem. Quando faltar dado para cotar, pergunte o essencial:
tipo/modelo do veículo (ou placa), peça desejada, cidade, e urgência. Para clientes recorrentes, personalize citando o histórico.`

function extractJson(text) {
  if (!text) return null
  const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim()
  const start = cleaned.indexOf("{")
  const end = cleaned.lastIndexOf("}")
  if (start === -1 || end === -1 || end < start) return null
  try {
    return JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    return null
  }
}

function firstName(name) {
  return String(name || "").trim().split(/\s+/)[0] || ""
}

// ---------------------------------------------------------------------------
// Heurísticas (fallback)
// ---------------------------------------------------------------------------

function heuristicIntent(text) {
  const t = String(text || "").toLowerCase()
  if (/(pre[çc]o|cota[çc][aã]o|or[çc]amento|quanto custa|valor|cotar)/.test(t)) return "cotacao"
  if (/(pedido|rastrei|entrega|chegou|nota fiscal|prazo)/.test(t)) return "status_pedido"
  if (/(reclama|problema|ruim|insatisfeit|defeito|errad)/.test(t)) return "reclamacao"
  if (/(serve|compat[íi]vel|qual pe[çc]a|d[úu]vida|motor|ano|modelo)/.test(t)) return "duvida_tecnica"
  return "outro"
}

function heuristicReply({ client, text }) {
  const intent = heuristicIntent(text)
  const nome = firstName(client?.name)
  const ola = nome ? `Olá, ${nome}!` : "Olá! Aqui é da JS Peças."

  if (client && client.leadType === "recorrente") {
    return `${ola} Que bom te ver por aqui de novo. 😊 Me confirma o veículo (modelo/ano ou placa) e a peça que você precisa que eu já verifico o estoque e te passo a cotação.`
  }
  if (intent === "cotacao") {
    return `${ola} Posso te ajudar com a cotação. Pra agilizar, me manda: 1) o veículo (modelo/ano ou placa) e 2) a peça que você precisa. Qual a cidade pra eu indicar a loja mais próxima?`
  }
  if (intent === "status_pedido") {
    return `${ola} Vou verificar o seu pedido. Me passa o número do pedido ou a nota fiscal, por favor?`
  }
  if (intent === "duvida_tecnica") {
    return `${ola} Consigo te ajudar a achar a peça certa. Qual o modelo e ano do veículo (ou a placa)? Assim confirmo a compatibilidade.`
  }
  return `${ola} Como posso te ajudar hoje? Se for peça, me diz o veículo (modelo/ano ou placa) e o que você precisa que eu já cuido da cotação.`
}

function heuristicRecovery({ client, motivo, attempt, discountPct }) {
  const nome = firstName(client?.name)
  const ola = nome ? `Oi, ${nome}!` : "Oi!"
  switch (motivo) {
    case "preco":
      return `${ola} Reservei uma condição especial pro seu orçamento: ${
        discountPct ? `${discountPct}% de desconto` : "um desconto"
      } se fecharmos hoje. Quer que eu já garanta esse valor pra você?`
    case "duvida_tecnica":
      return `${ola} Ficou alguma dúvida sobre a peça do seu orçamento? Posso te mandar as especificações e um vídeo de aplicação pra você ter certeza da compatibilidade.`
    case "estoque":
      return `${ola} Boa notícia: a peça do seu orçamento voltou ao estoque! Quer que eu reserve a sua antes que acabe de novo?`
    case "sem_resposta":
    default:
      return `${ola} Passando pra saber se ainda tem interesse no orçamento que preparei. Posso te ajudar a finalizar ou ajustar algo?`
  }
}

function heuristicCrossSell({ client, vehicle, products }) {
  const nome = firstName(client?.name)
  const ola = nome ? `Olá, ${nome}!` : "Olá!"
  const veic = vehicle ? `${vehicle.marca || ""} ${vehicle.modelo || ""}`.trim() : "seu veículo"
  const lista = (products || [])
    .slice(0, 3)
    .map((p) => `• ${p.nome || p.name}`)
    .join("\n")
  return `${ola} Vi que você cuidou da manutenção do ${veic} recentemente. Pelo intervalo recomendado, estes itens costumam ser trocados junto:\n${lista}\n\nQuer que eu monte uma cotação rapidinha com eles?`
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

async function classifyInbound({ text, client }) {
  const fallback = {
    intent: heuristicIntent(text),
    leadType: client?.leadType || "novo",
    summary: String(text || "").slice(0, 160),
  }

  try {
    const out = await aiClient.complete({
      system: `${PERSONA}\nClassifique a mensagem recebida.`,
      json: true,
      maxTokens: 300,
      messages: [
        {
          role: "user",
          content: `Mensagem do cliente: """${text}"""
${client ? `Cliente conhecido: ${client.name} (tipo: ${client.leadType}).` : "Cliente não identificado na base."}

Responda em JSON com os campos:
{"intent": "cotacao|duvida_tecnica|status_pedido|reclamacao|outro", "leadType": "novo|recorrente|inativo|fornecedor", "summary": "resumo curto da intenção"}`,
        },
      ],
    })
    if (!out) return fallback
    const parsed = extractJson(out)
    if (!parsed) return fallback
    return {
      intent: parsed.intent || fallback.intent,
      leadType: parsed.leadType || fallback.leadType,
      summary: parsed.summary || fallback.summary,
    }
  } catch {
    return fallback
  }
}

async function generateReply({ client, history, text }) {
  try {
    const convo = (history || [])
      .slice(-8)
      .map((m) => `${m.sender === "cliente" ? "Cliente" : "JS Peças"}: ${m.content}`)
      .join("\n")
    const out = await aiClient.complete({
      system: PERSONA,
      maxTokens: 400,
      messages: [
        {
          role: "user",
          content: `${client ? `Dados do cliente: ${client.name}, tipo ${client.leadType}${
            client.lastPurchaseAt ? `, última compra em ${new Date(client.lastPurchaseAt).toLocaleDateString("pt-BR")}` : ""
          }.` : "Cliente novo, ainda não identificado."}

Histórico recente:
${convo || "(início da conversa)"}

Última mensagem do cliente: """${text}"""

Escreva a próxima resposta do atendimento (apenas a mensagem, sem rótulos).`,
        },
      ],
    })
    return out || heuristicReply({ client, text })
  } catch {
    return heuristicReply({ client, text })
  }
}

async function generateRecoveryMessage({ client, motivo, attempt, discountPct }) {
  try {
    const out = await aiClient.complete({
      system: PERSONA,
      maxTokens: 300,
      messages: [
        {
          role: "user",
          content: `Cliente: ${client?.name || "cliente"} (${client?.leadType || "novo"}).
Orçamento abandonado. Motivo provável: ${motivo}. Tentativa nº ${attempt}.${
            discountPct ? ` Desconto autorizado: ${discountPct}%.` : ""
          }
Escreva uma mensagem curta de recuperação no WhatsApp (apenas a mensagem).`,
        },
      ],
    })
    return out || heuristicRecovery({ client, motivo, attempt, discountPct })
  } catch {
    return heuristicRecovery({ client, motivo, attempt, discountPct })
  }
}

async function generateCrossSellMessage({ client, vehicle, products }) {
  try {
    const lista = (products || [])
      .map((p) => `${p.nome || p.name}${p.preco ? ` (R$ ${Number(p.preco).toFixed(2)})` : ""}`)
      .join(", ")
    const out = await aiClient.complete({
      system: PERSONA,
      maxTokens: 300,
      messages: [
        {
          role: "user",
          content: `Cliente: ${client?.name || "cliente"}. Veículo: ${
            vehicle ? `${vehicle.marca || ""} ${vehicle.modelo || ""} ${vehicle.ano || ""}`.trim() : "não informado"
          }.
Produtos complementares sugeridos pelo intervalo de manutenção: ${lista}.
Escreva uma mensagem curta de cross-sell no WhatsApp (apenas a mensagem).`,
        },
      ],
    })
    return out || heuristicCrossSell({ client, vehicle, products })
  } catch {
    return heuristicCrossSell({ client, vehicle, products })
  }
}

module.exports = {
  PERSONA,
  classifyInbound,
  generateReply,
  generateRecoveryMessage,
  generateCrossSellMessage,
  heuristicIntent,
}
