"use client"

import { getStoredAuthToken } from "@/lib/api"
import type {
  Cliente,
  Loja,
  Produto,
  Veiculo,
  Conversa,
  Orcamento,
  CrossSellOffer,
  DashboardComercial,
  RecoveryPanel,
  IntegrationsStatus,
  SimulateResult,
} from "@/lib/js-pecas-types"

function resolveBaseUrl() {
  if (process.env.NEXT_PUBLIC_BACKEND_URL) return process.env.NEXT_PUBLIC_BACKEND_URL
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:4000`
  }
  return "http://localhost:4000"
}

const BASE_URL = resolveBaseUrl()

type Method = "GET" | "POST" | "PATCH" | "DELETE"

async function request<T>(path: string, opts: { method?: Method; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  const token = getStoredAuthToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`${BASE_URL}${path}`, {
    method: opts.method || "GET",
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })

  if (!res.ok) {
    let message = `Erro ${res.status}`
    try {
      const payload = (await res.json()) as { message?: string }
      if (payload?.message) message = payload.message
    } catch {
      // no-op
    }
    throw new Error(message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

function qs(params: Record<string, string | undefined>) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v)
  const s = sp.toString()
  return s ? `?${s}` : ""
}

// ---- Clientes ----
export const getClientes = (f: { leadType?: string; leadStatus?: string; search?: string } = {}) =>
  request<Cliente[]>(`/api/clients${qs(f)}`)
export const getCliente = (id: string) => request<Cliente>(`/api/clients/${id}`)
export const createCliente = (body: Partial<Cliente>) => request<Cliente>("/api/clients", { method: "POST", body })
export const updateCliente = (id: string, body: Partial<Cliente>) =>
  request<Cliente>(`/api/clients/${id}`, { method: "PATCH", body })
export const deleteCliente = (id: string) => request<void>(`/api/clients/${id}`, { method: "DELETE" })

// ---- Lojas ----
export const getLojas = () => request<Loja[]>("/api/lojas")
export const createLoja = (body: Partial<Loja>) => request<Loja>("/api/lojas", { method: "POST", body })
export const updateLoja = (id: string, body: Partial<Loja>) =>
  request<Loja>(`/api/lojas/${id}`, { method: "PATCH", body })
export const deleteLoja = (id: string) => request<void>(`/api/lojas/${id}`, { method: "DELETE" })

// ---- Produtos ----
export const getProdutos = (search?: string) => request<Produto[]>(`/api/produtos${qs({ search })}`)
export const createProduto = (body: Partial<Produto>) => request<Produto>("/api/produtos", { method: "POST", body })
export const updateProduto = (id: string, body: Partial<Produto>) =>
  request<Produto>(`/api/produtos/${id}`, { method: "PATCH", body })
export const deleteProduto = (id: string) => request<void>(`/api/produtos/${id}`, { method: "DELETE" })

// ---- Frota ----
export const getFrota = (clientId?: string) => request<Veiculo[]>(`/api/frota${qs({ clientId })}`)
export const createVeiculo = (body: Partial<Veiculo>) => request<Veiculo>("/api/frota", { method: "POST", body })
export const deleteVeiculo = (id: string) => request<void>(`/api/frota/${id}`, { method: "DELETE" })

// ---- Conversas (Atendimento) ----
export const getConversas = (status?: string) => request<Conversa[]>(`/api/conversas${qs({ status })}`)
export const getConversa = (id: string) => request<Conversa>(`/api/conversas/${id}`)
export const simulateMessage = (body: { phone: string; name?: string; text: string; autoReply?: boolean }) =>
  request<SimulateResult>("/api/conversas/simulate", { method: "POST", body })
export const sendConversaMessage = (id: string, text: string) =>
  request(`/api/conversas/${id}/messages`, { method: "POST", body: { text } })
export const aiReply = (id: string) => request(`/api/conversas/${id}/ai-reply`, { method: "POST" })
export const escalateConversa = (id: string) => request<Conversa>(`/api/conversas/${id}/escalate`, { method: "POST" })
export const closeConversa = (id: string) => request<Conversa>(`/api/conversas/${id}/close`, { method: "POST" })

// ---- Orçamentos + Recuperação ----
export const getOrcamentos = (status?: string) => request<Orcamento[]>(`/api/orcamentos${qs({ status })}`)
export const getOrcamento = (id: string) => request<Orcamento>(`/api/orcamentos/${id}`)
export const updateOrcamento = (id: string, body: { status?: string; motivoAbandono?: string | null }) =>
  request<Orcamento>(`/api/orcamentos/${id}`, { method: "PATCH", body })
export const recoverOrcamento = (id: string) => request(`/api/orcamentos/${id}/recover`, { method: "POST" })
export const runRecovery = () => request<{ detectedAbandoned: number; recoveries: number }>("/api/orcamentos/recuperacao/run", { method: "POST" })
export const getRecoveryPanel = () => request<RecoveryPanel>("/api/orcamentos/recuperacao/painel")

// ---- Cross-sell ----
export const getCrossSell = (status?: string) => request<CrossSellOffer[]>(`/api/crosssell${qs({ status })}`)
export const getElegiveis = () => request<Cliente[]>("/api/crosssell/elegiveis")
export const suggestCrossSell = (clientId: string) =>
  request<CrossSellOffer>("/api/crosssell/suggest", { method: "POST", body: { clientId } })
export const sendCrossSell = (id: string) => request(`/api/crosssell/${id}/send`, { method: "POST" })
export const updateCrossSell = (id: string, status: string) =>
  request<CrossSellOffer>(`/api/crosssell/${id}`, { method: "PATCH", body: { status } })

// ---- Dashboard ----
export const getDashboardComercial = () => request<DashboardComercial>("/api/dashboard/stats")

// ---- Integrações ----
export const getIntegrationsStatus = () => request<IntegrationsStatus>("/api/integrations/status")
export const getIntegration = (provider: string) =>
  request<{ provider: string; enabled: boolean; hasKey: boolean }>(`/api/integrations/${provider}`)
export const updateIntegration = (provider: string, body: { apiKey?: string | null; enabled?: boolean }) =>
  request<{ provider: string; enabled: boolean; hasKey: boolean }>(`/api/integrations/${provider}`, {
    method: "PATCH",
    body,
  })
