/**
 * Score preditivo de leads (heurística determinística).
 * Substituível por um modelo ML no futuro sem mudar a interface.
 *
 * Sinais considerados:
 *  - Tipo de lead (recorrente vale mais que inativo/novo)
 *  - Intenção detectada (cotação > status > dúvida > outro)
 *  - Tamanho da frota (mais veículos = mais potencial)
 *  - Recência da última compra
 *  - Volume histórico de compras
 *  - Velocidade de resposta do cliente
 */

const LEAD_TYPE_WEIGHT = {
  recorrente: 28,
  novo: 16,
  inativo: 10,
  fornecedor: 4,
}

const INTENT_WEIGHT = {
  cotacao: 26,
  status_pedido: 16,
  duvida_tecnica: 12,
  reclamacao: 8,
  outro: 4,
}

function daysSince(date) {
  if (!date) return null
  const ts = date instanceof Date ? date.getTime() : new Date(date).getTime()
  if (Number.isNaN(ts)) return null
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)))
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function scoreLead(signals = {}) {
  const reasons = []
  let score = 0

  const leadType = String(signals.leadType || "novo").toLowerCase()
  const leadWeight = LEAD_TYPE_WEIGHT[leadType] ?? 12
  score += leadWeight
  reasons.push(`Tipo "${leadType}" (+${leadWeight})`)

  const intent = String(signals.intent || "outro").toLowerCase()
  const intentWeight = INTENT_WEIGHT[intent] ?? 4
  score += intentWeight
  reasons.push(`Intenção "${intent}" (+${intentWeight})`)

  const fleetSize = Number(signals.fleetSize || 0)
  if (fleetSize > 0) {
    const fleetWeight = clamp(fleetSize * 4, 0, 20)
    score += fleetWeight
    reasons.push(`Frota com ${fleetSize} veículo(s) (+${fleetWeight})`)
  }

  const days = daysSince(signals.lastPurchaseAt)
  if (days !== null) {
    if (days <= 30) {
      score += 12
      reasons.push("Compra recente (<30d) (+12)")
    } else if (days <= 90) {
      score += 6
      reasons.push("Compra nos últimos 90d (+6)")
    } else if (days > 365) {
      score -= 6
      reasons.push("Sem comprar há +1 ano (-6)")
    }
  }

  const totalCompras = Number(signals.totalCompras || 0)
  if (totalCompras > 0) {
    const valueWeight = clamp(Math.floor(totalCompras / 5000) * 2, 0, 14)
    if (valueWeight > 0) {
      score += valueWeight
      reasons.push(`Histórico de compras relevante (+${valueWeight})`)
    }
  }

  if (signals.fast) {
    score += 8
    reasons.push("Respondeu rápido (+8)")
  }

  score = clamp(Math.round(score), 0, 100)

  let urgencia = "baixa"
  if (score >= 70) urgencia = "alta"
  else if (score >= 40) urgencia = "media"

  return { score, urgencia, reasons }
}

module.exports = { scoreLead, daysSince }
